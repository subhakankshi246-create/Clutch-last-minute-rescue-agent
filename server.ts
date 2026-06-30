import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const rawPort = process.env.PORT;
  const PORT = rawPort && !isNaN(parseInt(rawPort, 10)) ? parseInt(rawPort, 10) : 3000;

  app.use(express.json());

  // Lazy initialization of GoogleGenAI to prevent crashing on server boot if key is missing
  let aiClient: GoogleGenAI | null = null;
  function getAiClient(): GoogleGenAI {
    if (!aiClient) {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY environment variable is required. Please set it in your AI Studio Secrets panel.");
      }
      aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
    return aiClient;
  }

  // Helper function to format current date-time with user's timezone if available
  function getCurrentDateString(timezone?: string): string {
    const now = new Date();
    if (timezone) {
      try {
        const options: Intl.DateTimeFormatOptions = {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false
        };
        const formatted = new Intl.DateTimeFormat("sv-SE", options).format(now); // "YYYY-MM-DD HH:mm:ss"
        const isoLocal = formatted.replace(" ", "T"); // "YYYY-MM-DDTHH:mm:ss"
        return `${isoLocal} (Local Time, Timezone: ${timezone})`;
      } catch (e) {
        console.warn("Error formatting date with timezone:", timezone, e);
      }
    }
    return now.toISOString(); // fallback to UTC
  }

  // Helper function to handle generation with retries and fallback
  async function generateContentWithFallback(params: {
    model: string;
    contents: any;
    config?: any;
    timezone?: string;
  }) {
    const timezone = params.timezone;
    const dateStr = getCurrentDateString(timezone);
    const dateInstruction = `Today's date is ${dateStr}. Calculate all urgency, time-until-deadline, and heat scores relative to THIS date. `;

    if (params.config) {
      if (params.config.systemInstruction) {
        params.config.systemInstruction = dateInstruction + params.config.systemInstruction;
      } else {
        params.config.systemInstruction = dateInstruction;
      }
    } else {
      params.config = {
        systemInstruction: dateInstruction
      };
    }

    const modelsToTry = [
      params.model,
      "gemini-2.5-flash",
      "gemini-2.0-flash",
      "gemini-1.5-flash"
    ];
    let lastError: any = null;
    const ai = getAiClient();

    for (const currentModel of modelsToTry) {
      const attempts = 3;
      let delay = 1000; // start with 1s delay

      for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
          console.log(`[Clutch] Requesting content with model: ${currentModel} (attempt ${attempt}/${attempts})`);
          const res = await ai.models.generateContent({
            ...params,
            model: currentModel,
          });
          return res;
        } catch (err: any) {
          lastError = err;
          console.warn(`[Clutch] Error using model ${currentModel} (attempt ${attempt}/${attempts}):`, err.message || err);

          const errStr = String(err.message || "");
          const isTransient = err.status === 503 || err.status === 429 || 
                              errStr.includes("503") || 
                              errStr.includes("high demand") || 
                              errStr.includes("temporary") || 
                              errStr.includes("Resource exhausted") || 
                              errStr.includes("UNAVAILABLE");

          if (isTransient && attempt < attempts) {
            console.log(`[Clutch] Transient error detected. Retrying in ${delay}ms...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
            delay *= 2; // exponential backoff
          } else {
            break; // Try next model or fail
          }
        }
      }
    }
    throw lastError || new Error("Failed to generate content after trying multiple models.");
  }

  // API endpoint for triage
  app.post("/api/triage", async (req, res) => {
    try {
      const { prompt, rescueMode, timezone } = req.body;
      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ error: "Missing or invalid prompt in request body." });
      }

      let formattedPrompt = prompt;
      if (rescueMode) {
        // "adds urgency framing to the prompt sent to Gemini and sets rescue_mode true."
        formattedPrompt = `[CRITICAL PANIC / RESCUE MODE ACTIVATED] The user is in an absolute crisis and has activated RESCUE MODE. Maximize triage urgency, focus on direct life support triage for their schedule, and plan extremely short, high-impact immediate rescue actions. Here is their chaotic dump:\n\n${prompt}`;
      }

      const response = await generateContentWithFallback({
        model: "gemini-3.5-flash",
        contents: formattedPrompt,
        timezone,
        config: {
          systemInstruction: "You are Clutch, a last-minute rescue agent. Your job is not to remind people — it's to triage their panic, plan around their real habits, and start tasks for them. TRIAGE BY CONSEQUENCE, not by deadline: judge what actually happens if a task is missed, score 1-10 (10 = severe, unrecoverable), and explain why in one line. A low-stakes task due soon can rank below a high-stakes task due later. PLAN AGAINST THE REAL USER: if they mention habits like starting late or underestimating time, adjust your time estimates accordingly. ALWAYS CLOSE THE LOOP: recommend the single concrete next action per task, and which tool would help (calendar, draft, extension_email, or none). Be direct, warm, a little urgent. No fluff.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              triage: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    task: { type: Type.STRING },
                    heat_score: { type: Type.INTEGER, description: "A number from 1 to 10" },
                    reason: { type: Type.STRING, description: "One line explaining the consequence score" },
                    real_time_estimate_mins: { type: Type.INTEGER },
                    next_action: { type: Type.STRING },
                    recommended_tool: { 
                      type: Type.STRING, 
                      description: "Must be one of: calendar, draft, extension_email, none" 
                    }
                  },
                  required: ["task", "heat_score", "reason", "real_time_estimate_mins", "next_action", "recommended_tool"]
                }
              },
              rescue_mode: { type: Type.BOOLEAN },
              agent_message: { type: Type.STRING }
            },
            required: ["triage", "rescue_mode", "agent_message"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("No response received from Gemini.");
      }

      const data = JSON.parse(responseText);
      
      // Ensure rescue_mode matches what was requested/returned
      if (rescueMode) {
        data.rescue_mode = true;
      }

      res.json(data);
    } catch (error: any) {
      console.error("Triage API error:", error);
      res.status(500).json({ error: error.message || "An error occurred during triage." });
    }
  });

  // API endpoint for generating drafts
  app.post("/api/draft", async (req, res) => {
    try {
      const { task, reason, nextAction, toolType, contextDump, timezone } = req.body;
      if (!task) {
        return res.status(400).json({ error: "Missing task for draft generation." });
      }

      const systemPrompt = toolType === "extension_email" 
        ? "You are Clutch, a supportive yet highly practical last-minute rescue agent. Draft a polite, clear, professional email requesting a brief deadline extension for this task. It must sound honest, direct, and explain the concrete next steps being taken to finish it. Keep it elegant, friendly, and concise. Do not use generic placeholders like [Insert Name] except where absolutely necessary — instead write it dynamically as much as possible."
        : "You are Clutch, an urgent last-minute rescue agent. Analyze the task and generate a genuinely usable first-draft (e.g., a cover letter opening, email body, essay intro, proposal summary, outline, or code boilerplate—whichever is most appropriate, inferred directly from the task name and context) to get the user over their starting paralysis. Ensure it's high-quality, practical, warm, and highly relevant so they can immediately edit or use it.";

      const userPrompt = `Task: "${task}"\nConsequence/Reason: "${reason || ''}"\nNext action required: "${nextAction || ''}"\nContext/Habits mentioned: "${contextDump || ''}"`;

      const response = await generateContentWithFallback({
        model: "gemini-3.5-flash",
        contents: userPrompt,
        timezone,
        config: {
          systemInstruction: systemPrompt,
        }
      });

      res.json({ draft: response.text });
    } catch (error: any) {
      console.error("Draft generation error:", error);
      res.status(500).json({ error: error.message || "An error occurred during draft generation." });
    }
  });

  // API endpoint to break down a task into 3-6 micro-steps for Focus Mode
  app.post("/api/focus-steps", async (req, res) => {
    try {
      const { task, timezone } = req.body;
      if (!task) {
        return res.status(400).json({ error: "Missing task to break down." });
      }

      const prompt = `Break down this task into 3-6 concrete micro-steps, each doable in 2-5 minutes.
Task: "${task}"

Requirements:
1. The first step MUST be the absolute smallest possible physical first action (e.g., "Open a blank document and type the title", "Pick up a pen and index card", "Log into the website dashboard").
2. Every step must feel achievable, highly concrete, and low-friction.
3. Each step needs a suggested time duration between 2 and 5 minutes.
4. Keep the steps completely focused on building forward momentum to break paralysis.`;

      const response = await generateContentWithFallback({
        model: "gemini-3.5-flash",
        contents: prompt,
        timezone,
        config: {
          systemInstruction: "You are Clutch, a supportive last-minute rescue agent. Your goal is to defeat task paralysis by breaking a hard task into extremely small, physical, micro-steps. No fluff, just momentum-building actions.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    step: { type: Type.STRING, description: "A 2-5 minute actionable micro-step" },
                    duration_mins: { type: Type.INTEGER, description: "Suggested duration in minutes, between 2 and 5" }
                  },
                  required: ["step", "duration_mins"]
                }
              },
              encouragement: { type: Type.STRING, description: "A supportive, direct, short encouraging sentence to kick them off." }
            },
            required: ["steps", "encouragement"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("No response received from Gemini.");
      }

      const data = JSON.parse(responseText);
      res.json(data);
    } catch (error: any) {
      console.error("Focus steps error:", error);
      res.status(500).json({ error: error.message || "An error occurred during focus steps generation." });
    }
  });

  // Vite integration
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

startServer();
