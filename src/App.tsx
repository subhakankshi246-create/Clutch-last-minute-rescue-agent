/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Zap,
  Mic,
  MicOff,
  AlertTriangle,
  CheckCircle,
  Calendar as CalendarIcon,
  Mail,
  FileText,
  Loader2,
  Sparkles,
  Copy,
  Clock,
  Check,
  X,
  RefreshCw,
  Info,
  ChevronRight,
  TrendingUp,
  AlertOctagon,
  Play,
  Pause,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Award,
  Trophy,
  Plus,
  Minus,
  ListTodo,
  CheckSquare,
  Square,
  Sun,
  Moon,
  History,
  Search,
  Trash,
  Volume2,
  VolumeX
} from "lucide-react";

interface TriageItem {
  task: string;
  heat_score: number;
  reason: string;
  real_time_estimate_mins: number;
  next_action: string;
  recommended_tool: "calendar" | "draft" | "extension_email" | "none";
}

interface TriageResult {
  triage: TriageItem[];
  rescue_mode: boolean;
  agent_message: string;
}

interface TriageSession {
  id: string;
  timestamp: number;
  inputText: string;
  result: TriageResult;
  completedTasks: string[];
}

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("clutch-theme");
    return saved === "light" ? "light" : "dark";
  });

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("clutch-theme", nextTheme);
  };

  const [prompt, setPrompt] = useState("");
  const [rescueMode, setRescueMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TriageResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeActionItem, setActiveActionItem] = useState<TriageItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [generatedDraft, setGeneratedDraft] = useState<string>("");
  const [copiedText, setCopiedText] = useState(false);

  // Calendar specific state
  const [calendarDate, setCalendarDate] = useState("");
  const [calendarTime, setCalendarTime] = useState("");

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<any>(null);

  // Success toast/message state
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Focus Mode state
  const [focusItem, setFocusItem] = useState<TriageItem | null>(null);
  const [focusSteps, setFocusSteps] = useState<Array<{ step: string; duration_mins: number; completed: boolean }>>([]);
  const [focusEncouragement, setFocusEncouragement] = useState("");
  const [focusLoading, setFocusLoading] = useState(false);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [completedTasks, setCompletedTasks] = useState<string[]>([]);
  const [showDoneModal, setShowDoneModal] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [focusQueue, setFocusQueue] = useState<TriageItem[]>([]);
  const [focusQueueIndex, setFocusQueueIndex] = useState<number>(0);

  // Celebrate Panic Defused states
  const [hasCelebratedAllDone, setHasCelebratedAllDone] = useState(false);
  const [showDefusedBanner, setShowDefusedBanner] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // History & Sidebar states
  const [history, setHistory] = useState<TriageSession[]>(() => {
    try {
      const saved = localStorage.getItem("clutch-history");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to parse triage history:", e);
      return [];
    }
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 1024;
    }
    return true;
  });
  const [searchQuery, setSearchQuery] = useState("");

  // Sound enablement state
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("clutch-sound-enabled");
      return saved !== "false";
    } catch (e) {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("clutch-sound-enabled", String(soundEnabled));
    } catch (e) {
      console.error("Failed to save sound setting:", e);
    }
  }, [soundEnabled]);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        audioCtxRef.current = new AudioContextClass();
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume();
    }
  };

  const playTickSound = () => {
    if (!soundEnabled) return;
    initAudio();
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(900, ctx.currentTime);

      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch (err) {
      console.error("Failed to play tick sound:", err);
    }
  };

  const playOvertimeAlert = () => {
    if (!soundEnabled) return;
    initAudio();
    const ctx = audioCtxRef.current;
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      
      // Tone 1
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = "triangle";
      osc1.frequency.setValueAtTime(440, now);
      gain1.gain.setValueAtTime(0.15, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.2);

      // Tone 2
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(880, now + 0.1);
      gain2.gain.setValueAtTime(0.15, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.4);
    } catch (err) {
      console.error("Failed to play overtime alert:", err);
    }
  };

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    } else {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onresult = (event: any) => {
        let interimTranscript = "";
        let finalTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }

        if (finalTranscript) {
          setPrompt((prev) => (prev ? prev + " " + finalTranscript : finalTranscript));
        }
      };

      rec.onerror = (e: any) => {
        console.error("Speech recognition error:", e);
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  const toggleRecording = () => {
    if (!speechSupported) {
      // Simulate speech input if unsupported or in restrictive iframe
      const presets = [
        "I am so behind on my quarterly design proposal due in two hours and my inbox has 80 unread emails including my manager asking for an update. I always underestimate how long slide creation takes.",
        "I missed three client drafts yesterday because I got distracted. I also need to pay the electricity bill before it gets disconnected tonight and walk the dog before he ruins the carpet.",
        "I need to study for my algorithms exam tomorrow morning. I haven't opened the textbook, and my friend wants me to help them move furniture today. I feel paralyzed with anxiety."
      ];
      const randomPreset = presets[Math.floor(Math.random() * presets.length)];
      setPrompt((prev) => (prev ? prev + "\n" + randomPreset : randomPreset));
      showToast("Simulated voice input dump added! (Web Speech API is unavailable in this sandbox environment)");
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsRecording(true);
        showToast("Listening... Speak your mind. Click mic again to stop.");
      } catch (err) {
        console.error(err);
        setIsRecording(false);
      }
    }
  };

  // Timer Effect for active step countdown and overtime counting
  useEffect(() => {
    let interval: any = null;
    if (timerActive) {
      interval = setInterval(() => {
        const nextSecs = timerSeconds - 1;
        setTimerSeconds(nextSecs);

        // Play sounds based on the remaining time transition
        if (nextSecs <= 15 && nextSecs > 0) {
          playTickSound();
        } else if (nextSecs === 0) {
          playOvertimeAlert();
        }
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerActive, timerSeconds, soundEnabled]);

  // physics-based canvas confetti particle system
  const triggerConfetti = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    interface Particle {
      x: number;
      y: number;
      size: number;
      color: string;
      speedX: number;
      speedY: number;
      rotation: number;
      rotationSpeed: number;
      opacity: number;
    }

    const colors = ["#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6", "#f43f5e", "#06b6d4"];
    const particles: Particle[] = [];

    // Left and right side triumph cannons
    const count = 80;
    for (let i = 0; i < count; i++) {
      const fromLeft = Math.random() < 0.5;
      particles.push({
        x: fromLeft ? 0 : canvas.width,
        y: canvas.height - 50,
        size: Math.random() * 8 + 6,
        color: colors[Math.floor(Math.random() * colors.length)],
        speedX: fromLeft ? Math.random() * 12 + 6 : -Math.random() * 12 - 6,
        speedY: -Math.random() * 14 - 8,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 8,
        opacity: 1,
      });
    }

    // Top confetti sprinkle rain
    for (let i = 0; i < 30; i++) {
      particles.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 400,
        y: -20,
        size: Math.random() * 6 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        speedX: (Math.random() - 0.5) * 3,
        speedY: Math.random() * 3 + 3,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 5,
        opacity: 1,
      });
    }

    let animationFrameId: number;

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let active = false;

      particles.forEach((p) => {
        if (p.opacity <= 0) return;

        p.x += p.speedX;
        p.y += p.speedY;
        p.speedY += 0.3; // gravity
        p.speedX *= 0.985; // drag/friction
        p.rotation += p.rotationSpeed;
        p.opacity -= 0.007; // fade

        if (p.y < canvas.height && p.opacity > 0) {
          active = true;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate((p.rotation * Math.PI) / 180);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = p.opacity;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
          ctx.restore();
        }
      });

      if (active) {
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    const handleResize = () => {
      if (canvas) {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }
    };
    window.addEventListener("resize", handleResize);

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", handleResize);
    };
  };

  // Monitor total task completion to trigger Panic Defused celebration
  useEffect(() => {
    if (result && result.triage && result.triage.length > 0) {
      const allDone = result.triage.every((item) => completedTasks.includes(item.task));
      if (allDone && !hasCelebratedAllDone) {
        setHasCelebratedAllDone(true);
        setShowDefusedBanner(true);
      } else if (!allDone && hasCelebratedAllDone) {
        setHasCelebratedAllDone(false);
      }
    }
  }, [completedTasks, result, hasCelebratedAllDone]);

  // Initiate confetti on canvas mount
  useEffect(() => {
    if (showDefusedBanner) {
      const timer = setTimeout(() => {
        const cleanUp = triggerConfetti();
        return () => {
          if (cleanUp) cleanUp();
        };
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [showDefusedBanner]);

  const handleStartFocus = async (item: TriageItem, queue?: TriageItem[], queueIndex?: number) => {
    setFocusLoading(true);
    setFocusItem(item);
    setFocusSteps([]);
    setFocusEncouragement("");
    setError(null);
    setShowDoneModal(false);

    if (queue) {
      setFocusQueue(queue);
      setFocusQueueIndex(queueIndex ?? 0);
    } else {
      setFocusQueue([item]);
      setFocusQueueIndex(0);
    }
    
    try {
      const res = await fetch("/api/focus-steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: item.task,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        })
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to break down the task.");
      }

      const data = await res.json();
      const steps = (data.steps || []).map((s: any) => ({
        step: s.step,
        duration_mins: s.duration_mins || 3,
        completed: false
      }));

      setFocusSteps(steps);
      setFocusEncouragement(data.encouragement || "Let's defeat paralysis together, one physical step at a time.");
      setActiveStepIndex(0);
      
      if (steps.length > 0) {
        setTimerSeconds(steps[0].duration_mins * 60);
      } else {
        setTimerSeconds(180); // default to 3 mins
      }
      setTimerActive(true);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred starting Focus Mode.");
      setFocusItem(null);
    } finally {
      setFocusLoading(false);
    }
  };

  const handleStartQueueFocus = (itemsToFocus: TriageItem[]) => {
    if (itemsToFocus.length === 0) {
      showToast("Please select at least one task to focus on.");
      return;
    }
    // Prioritize items that are not completed yet, or use all items if all selected are already done
    const activeItems = itemsToFocus.filter(item => !completedTasks.includes(item.task));
    const finalQueue = activeItems.length > 0 ? activeItems : itemsToFocus;

    setFocusQueue(finalQueue);
    setFocusQueueIndex(0);
    handleStartFocus(finalQueue[0], finalQueue, 0);
  };

  const toggleStepCompleted = (index: number) => {
    const updated = [...focusSteps];
    updated[index].completed = !updated[index].completed;
    setFocusSteps(updated);

    if (updated[index].completed) {
      const allDone = updated.every((s) => s.completed);
      if (allDone) {
        setTimerActive(false);
        setCompletedTasks((prev) => [...prev, focusItem?.task || ""]);
        setShowDoneModal(true);
        showToast("✨ Beautifully done! Task completely completed.");
      } else {
        // If the current step is the one completed, auto-advance to next incomplete step
        if (index === activeStepIndex) {
          const nextIncomplete = updated.findIndex((s, i) => !s.completed && i > index);
          const firstIncomplete = updated.findIndex((s) => !s.completed);
          const targetIndex = nextIncomplete !== -1 ? nextIncomplete : firstIncomplete;
          
          if (targetIndex !== -1) {
            setActiveStepIndex(targetIndex);
            setTimerSeconds(updated[targetIndex].duration_mins * 60);
            setTimerActive(true);
          }
        }
      }
    }
  };

  const selectActiveStep = (index: number) => {
    initAudio();
    setActiveStepIndex(index);
    setTimerSeconds(focusSteps[index].duration_mins * 60);
    setTimerActive(true);
  };

  const adjustTimer = (seconds: number) => {
    setTimerSeconds((prev) => Math.max(0, prev + seconds));
  };

  const resetTimer = () => {
    if (focusSteps[activeStepIndex]) {
      setTimerSeconds(focusSteps[activeStepIndex].duration_mins * 60);
      setTimerActive(false);
    }
  };

  const showToast = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => {
      setSuccessMessage(null);
    }, 4000);
  };

  // Sync task completion status updates back to the active session inside history
  useEffect(() => {
    if (activeSessionId) {
      setHistory((prevHistory) => {
        const sessionIndex = prevHistory.findIndex((s) => s.id === activeSessionId);
        if (sessionIndex !== -1) {
          const currentCompleted = prevHistory[sessionIndex].completedTasks || [];
          const isSame =
            currentCompleted.length === completedTasks.length &&
            currentCompleted.every((t) => completedTasks.includes(t)) &&
            completedTasks.every((t) => currentCompleted.includes(t));
          
          if (!isSame) {
            const updatedHistory = prevHistory.map((s) => {
              if (s.id === activeSessionId) {
                return { ...s, completedTasks };
              }
              return s;
            });
            localStorage.setItem("clutch-history", JSON.stringify(updatedHistory));
            return updatedHistory;
          }
        }
        return prevHistory;
      });
    }
  }, [completedTasks, activeSessionId]);

  // Load a past triage session from history
  const loadSession = (session: TriageSession) => {
    setActiveSessionId(session.id);
    setPrompt(session.inputText);
    setResult(session.result);
    setCompletedTasks(session.completedTasks || []);
    if (session.result && session.result.triage) {
      setSelectedTasks(session.result.triage.map((t) => t.task));
    } else {
      setSelectedTasks([]);
    }
    // Clear out focus mode/banner states when switching sessions
    setFocusQueue([]);
    setFocusQueueIndex(0);
    setFocusItem(null);
    setTimerActive(false);
    setTimerSeconds(0);
    setShowDefusedBanner(false);
    setHasCelebratedAllDone(false);
    showToast("Loaded triage session from history.");
  };

  // Delete an individual history session
  const deleteSession = (id: string) => {
    setHistory((prevHistory) => {
      const updated = prevHistory.filter((s) => s.id !== id);
      localStorage.setItem("clutch-history", JSON.stringify(updated));
      return updated;
    });
    if (activeSessionId === id) {
      setActiveSessionId(null);
      setResult(null);
      setPrompt("");
      setCompletedTasks([]);
      setSelectedTasks([]);
    }
    showToast("Session deleted.");
  };

  // Clear all triage history
  const clearAllHistory = () => {
    if (window.confirm("Are you sure you want to clear your entire triage history? This action is permanent.")) {
      localStorage.removeItem("clutch-history");
      setHistory([]);
      setActiveSessionId(null);
      setResult(null);
      setPrompt("");
      setCompletedTasks([]);
      setSelectedTasks([]);
      showToast("Triage history cleared.");
    }
  };

  const handleTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setActiveActionItem(null);
    setGeneratedDraft("");
    setCompletedTasks([]);
    setSelectedTasks([]);
    setFocusQueue([]);
    setFocusQueueIndex(0);
    setHasCelebratedAllDone(false);
    setShowDefusedBanner(false);

    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          rescueMode,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to compile panic triage.");
      }

      const data = await res.json();
      setResult(data);
      if (data && data.triage) {
        setSelectedTasks(data.triage.map((item: any) => item.task));
        
        // Save new triage session to history
        const sessionId = `session_${Date.now()}`;
        const newSession: TriageSession = {
          id: sessionId,
          timestamp: Date.now(),
          inputText: prompt,
          result: data,
          completedTasks: [],
        };
        setHistory((prev) => {
          const updated = [newSession, ...prev];
          localStorage.setItem("clutch-history", JSON.stringify(updated));
          return updated;
        });
        setActiveSessionId(sessionId);
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  // Preset prompts
  const loadPreset = (text: string, isRescue: boolean) => {
    setPrompt(text);
    setRescueMode(isRescue);
  };

  // Generate draft for tools
  const handleActionClick = async (item: TriageItem) => {
    setActiveActionItem(item);
    setGeneratedDraft("");
    setCalendarDate("");
    setCalendarTime("");

    if (item.recommended_tool === "draft" || item.recommended_tool === "extension_email") {
      setActionLoading(true);
      try {
        const res = await fetch("/api/draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            task: item.task,
            reason: item.reason,
            nextAction: item.next_action,
            toolType: item.recommended_tool,
            contextDump: prompt,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
          }),
        });
        if (!res.ok) throw new Error("Failed to generate draft.");
        const data = await res.json();
        setGeneratedDraft(data.draft);
      } catch (err) {
        setGeneratedDraft(`Clutch Draft:\n\nRegarding: ${item.task}\n\nI am currently working on this task and am actively prioritizing its delivery. Here is my immediate action plan:\n\n- ${item.next_action}\n\nThank you for your understanding.`);
      } finally {
        setActionLoading(false);
      }
    } else if (item.recommended_tool === "calendar") {
      // Default to today or tomorrow, calculate a reasonable time block
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const day = String(now.getDate()).padStart(2, '0');
      setCalendarDate(`${year}-${month}-${day}`);
      
      const hours = String((now.getHours() + 1) % 24).padStart(2, '0');
      setCalendarTime(`${hours}:00`);
    }
  };

  const handleCopyDraft = () => {
    navigator.clipboard.writeText(generatedDraft);
    setCopiedText(true);
    showToast("✓ Copied draft to clipboard!");
    setTimeout(() => setCopiedText(false), 2000);
  };

  const handleDownloadICS = (item: TriageItem) => {
    if (!calendarDate || !calendarTime) {
      showToast("Please pick a valid date and time.");
      return;
    }

    try {
      const dtStartStr = `${calendarDate.replace(/-/g, "")}T${calendarTime.replace(/:/g, "")}00`;
      
      // Calculate end time
      const [hours, minutes] = calendarTime.split(":").map(Number);
      const startDate = new Date(`${calendarDate}T${calendarTime}`);
      const endDate = new Date(startDate.getTime() + item.real_time_estimate_mins * 60000);
      
      const endYear = endDate.getFullYear();
      const endMonth = String(endDate.getMonth() + 1).padStart(2, '0');
      const endDay = String(endDate.getDate()).padStart(2, '0');
      const endHours = String(endDate.getHours()).padStart(2, '0');
      const endMins = String(endDate.getMinutes()).padStart(2, '0');
      
      const dtEndStr = `${endYear}${endMonth}${endDay}T${endHours}${endMins}00`;

      const icsContent = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Clutch Last-Minute Rescue//EN",
        "BEGIN:VEVENT",
        `SUMMARY:Clutch Focus: ${item.task.replace(/,/g, "\\,")}`,
        `DESCRIPTION:Clutch rescue plan. Next action: ${item.next_action.replace(/,/g, "\\,")}\\nConsequence context: ${item.reason.replace(/,/g, "\\,")}`,
        `DTSTART:${dtStartStr}`,
        `DTEND:${dtEndStr}`,
        "END:VEVENT",
        "END:VCALENDAR"
      ].join("\r\n");

      const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `clutch_rescue_${item.task.toLowerCase().replace(/[^a-z0-9]/g, "_")}.ics`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast("✓ Calendar event (.ics) downloaded!");
      setActiveActionItem(null);
    } catch (err) {
      showToast("Error generating calendar file. Copying details instead.");
    }
  };

  const buildGoogleCalendarUrl = (item: TriageItem) => {
    const startDate = new Date();
    startDate.setHours(startDate.getHours() + 1);
    startDate.setMinutes(0);
    startDate.setSeconds(0);
    startDate.setMilliseconds(0);

    const endDate = new Date(startDate.getTime() + item.real_time_estimate_mins * 60000);

    const formatGCalDate = (date: Date): string => {
      const yyyy = date.getFullYear();
      const mm = String(date.getMonth() + 1).padStart(2, '0');
      const dd = String(date.getDate()).padStart(2, '0');
      const hh = String(date.getHours()).padStart(2, '0');
      const min = String(date.getMinutes()).padStart(2, '0');
      const ss = String(date.getSeconds()).padStart(2, '0');
      return `${yyyy}${mm}${dd}T${hh}${min}${ss}`;
    };

    const startStr = formatGCalDate(startDate);
    const endStr = formatGCalDate(endDate);

    const title = item.task;
    const details = `Immediate Next Action Required: ${item.next_action}\n\nConsequence context if missed:\n${item.reason}\n\nTime allocated: ${item.real_time_estimate_mins} minutes\nTriaged by Clutch last-minute rescue agent.`;

    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${startStr}/${endStr}&details=${encodeURIComponent(details)}`;
  };

  const buildCustomGCalUrl = (item: TriageItem) => {
    if (!calendarDate || !calendarTime) return "#";
    try {
      const startDate = new Date(`${calendarDate}T${calendarTime}`);
      const endDate = new Date(startDate.getTime() + item.real_time_estimate_mins * 60000);

      const formatGCalDate = (date: Date): string => {
        const yyyy = date.getFullYear();
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        const dd = String(date.getDate()).padStart(2, '0');
        const hh = String(date.getHours()).padStart(2, '0');
        const min = String(date.getMinutes()).padStart(2, '0');
        const ss = String(date.getSeconds()).padStart(2, '0');
        return `${yyyy}${mm}${dd}T${hh}${min}${ss}`;
      };

      const startStr = formatGCalDate(startDate);
      const endStr = formatGCalDate(endDate);

      const title = item.task;
      const details = `Immediate Next Action Required: ${item.next_action}\n\nConsequence context if missed:\n${item.reason}\n\nTime allocated: ${item.real_time_estimate_mins} minutes\nTriaged by Clutch last-minute rescue agent.`;

      return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${startStr}/${endStr}&details=${encodeURIComponent(details)}`;
    } catch (e) {
      return "#";
    }
  };

  const getHeatColorClasses = (score: number) => {
    if (theme === "light") {
      if (score >= 8) {
        return {
          bg: "bg-red-50/80 border-red-200/80 hover:border-red-400/80 text-red-950",
          badge: "bg-red-100 text-red-700 border-red-200",
          text: "text-red-800 bg-red-50/50 border-red-100/40",
          pulse: "bg-red-500",
          glow: "shadow-red-100/50"
        };
      } else if (score >= 5) {
        return {
          bg: "bg-amber-50/80 border-amber-200/80 hover:border-amber-400/80 text-amber-950",
          badge: "bg-amber-100 text-amber-700 border-amber-200",
          text: "text-amber-800 bg-amber-50/50 border-amber-100/40",
          pulse: "bg-amber-500",
          glow: "shadow-amber-100/50"
        };
      } else {
        return {
          bg: "bg-emerald-50/80 border-emerald-200/80 hover:border-emerald-400/80 text-emerald-950",
          badge: "bg-emerald-100 text-emerald-700 border-emerald-200",
          text: "text-emerald-800 bg-emerald-50/50 border-emerald-100/40",
          pulse: "bg-emerald-500",
          glow: "shadow-emerald-100/50"
        };
      }
    }

    if (score >= 8) {
      return {
        bg: "bg-red-950/40 border-red-800/60 hover:border-red-600/80",
        badge: "bg-red-500/20 text-red-400 border-red-500/30",
        text: "text-red-300",
        pulse: "bg-red-500",
        glow: "shadow-red-950/20"
      };
    } else if (score >= 5) {
      return {
        bg: "bg-amber-950/30 border-amber-800/40 hover:border-amber-600/60",
        badge: "bg-amber-500/20 text-amber-300 border-amber-500/30",
        text: "text-amber-200",
        pulse: "bg-amber-500",
        glow: "shadow-amber-950/20"
      };
    } else {
      return {
        bg: "bg-emerald-950/20 border-emerald-900/40 hover:border-emerald-600/50",
        badge: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        text: "text-emerald-300",
        pulse: "bg-emerald-500",
        glow: "shadow-emerald-950/10"
      };
    }
  };

  if (focusItem) {
    const activeStep = focusSteps[activeStepIndex];
    const totalSteps = focusSteps.length;
    const allStepsCompleted = focusSteps.length > 0 && focusSteps.every(s => s.completed);

    // Format timer
    const formatTime = (secs: number) => {
      const isNegative = secs < 0;
      const absSecs = Math.abs(secs);
      const m = Math.floor(absSecs / 60);
      const s = absSecs % 60;
      const timeStr = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      return isNegative ? `−${timeStr}` : timeStr;
    };

    return (
      <div className={`min-h-screen ${theme === "dark" ? "bg-[#040608] text-[#e1e4ea]" : "bg-[#f5f3ef] text-[#1e2025]"} font-sans selection:bg-amber-500/30 selection:text-white flex flex-col justify-between relative overflow-hidden transition-colors duration-200`}>
        {/* Subtle decorative background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b from-amber-500/5 to-transparent blur-3xl pointer-events-none" />

        {/* Top reassuring bar */}
        <div className={`relative z-10 border-b ${theme === "dark" ? "border-gray-900 bg-[#07090d]/60" : "border-gray-200 bg-[#eae6df]/80"} backdrop-blur-md px-4 py-3 flex items-center justify-between transition-colors duration-200`}>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setFocusItem(null);
                setTimerActive(false);
                setFocusQueue([]);
                setFocusQueueIndex(0);
              }}
              className={`flex items-center gap-2 text-xs transition-colors py-1.5 px-3 rounded-lg font-mono ${theme === "dark" ? "text-gray-400 hover:text-white hover:bg-gray-900 border-gray-900" : "text-gray-600 hover:text-gray-900 hover:bg-gray-100 border-gray-200"} border`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit Focus Session</span>
            </button>

            {focusQueue.length > 1 && focusQueueIndex + 1 < focusQueue.length && (
              <button
                onClick={() => {
                  const nextIndex = focusQueueIndex + 1;
                  setFocusQueueIndex(nextIndex);
                  const nextItem = focusQueue[nextIndex];
                  handleStartFocus(nextItem, focusQueue, nextIndex);
                  showToast("Skipped to the next task in queue.");
                }}
                className={`flex items-center gap-1.5 text-xs text-amber-500 hover:text-amber-400 transition-colors py-1.5 px-3 rounded-lg font-mono border ${theme === "dark" ? "border-gray-900 hover:bg-gray-900" : "border-gray-200 hover:bg-gray-100"}`}
              >
                <span>Skip Task</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className={`p-1.5 rounded-lg border transition-colors ${theme === "dark" ? "border-gray-900 bg-gray-950 hover:bg-gray-900 text-gray-400 hover:text-white" : "border-gray-200 bg-white hover:bg-gray-100 text-gray-600 hover:text-gray-900"}`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-amber-500" />}
            </button>
          </div>

          <div className="flex flex-col items-end gap-0.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-amber-500"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </span>
              <span className="text-xs font-bold font-mono tracking-wider text-amber-500 uppercase">
                CLUTCH FOCUS SESSION
              </span>
            </div>
            {focusQueue.length > 1 && (
              <span className={`text-[10px] font-mono ${theme === "dark" ? "text-gray-400" : "text-gray-600"}`}>
                Task {focusQueueIndex + 1} of {focusQueue.length} in queue
              </span>
            )}
          </div>
        </div>

        {/* Main interactive area */}
        <main className="relative z-10 max-w-5xl w-full mx-auto px-4 py-8 md:py-12 flex-grow flex flex-col justify-center">
          {focusLoading ? (
            <div className="text-center space-y-8 py-12 max-w-md mx-auto">
              <div className="relative flex items-center justify-center">
                {/* Custom animated breathing ring */}
                <div className="w-24 h-24 rounded-full border-2 border-amber-500/20 animate-pulse absolute" />
                <div className="w-16 h-16 rounded-full border border-amber-500/30 animate-ping absolute" />
                <div className="w-20 h-20 bg-amber-500/5 border border-amber-500/40 rounded-full flex items-center justify-center animate-spin duration-3000">
                  <Zap className="w-6 h-6 text-amber-400" />
                </div>
              </div>

              <div className="space-y-3">
                <h2 className={`text-lg font-bold font-mono uppercase tracking-wider ${theme === "dark" ? "text-white" : "text-gray-900"}`}>
                  Dismantling Task Paralysis...
                </h2>
                <p className={`text-sm italic ${theme === "dark" ? "text-gray-400" : "text-gray-600"}`}>
                  "{focusItem.task}"
                </p>
                <p className={`text-xs leading-relaxed font-mono ${theme === "dark" ? "text-gray-500" : "text-gray-600"}`}>
                  Clutch is structuring 3-6 low-friction micro-steps starting with the absolute smallest physical action. Breathe in, breathe out.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Left Column: Focused Action Step (7 cols) */}
              <div className={`lg:col-span-7 border rounded-2xl p-6 md:p-8 relative overflow-hidden flex flex-col justify-between min-h-[460px] transition-all duration-200 ${theme === "dark" ? "bg-[#0b0e14] border-gray-900 shadow-2xl" : "bg-white border-gray-200 shadow-xl"}`}>
                {/* Card Background Subtle Accent */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />

                <div className="space-y-6">
                  {/* Step indicator */}
                  <div className="flex items-center justify-between">
                    <span className="bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold uppercase font-mono px-2.5 py-1 rounded-full tracking-wider">
                      Step {activeStepIndex + 1} of {totalSteps}
                    </span>
                    <span className={`text-[10px] font-mono uppercase ${theme === "dark" ? "text-gray-500" : "text-gray-400"}`}>
                      Current Task Focus
                    </span>
                  </div>

                  {/* Task details */}
                  <div className="space-y-2">
                    <h4 className={`text-xs font-semibold uppercase tracking-widest font-mono ${theme === "dark" ? "text-gray-500" : "text-gray-400"}`}>
                      Target Task:
                    </h4>
                    <p className={`text-sm font-medium ${theme === "dark" ? "text-gray-300" : "text-gray-850"}`}>
                      {focusItem.task}
                    </p>
                  </div>

                  {/* Active Step Large Title */}
                  <div className={`py-2 border-t border-b ${theme === "dark" ? "border-gray-900" : "border-gray-200"}`}>
                    <h2 className={`text-xl md:text-2xl font-extrabold tracking-tight leading-relaxed ${theme === "dark" ? "text-white" : "text-gray-900"}`}>
                      {activeStep ? activeStep.step : "No steps generated."}
                    </h2>
                  </div>
                </div>

                {/* Step Timer & Actions */}
                <div className={`mt-8 pt-6 border-t ${theme === "dark" ? "border-gray-900" : "border-gray-200"} space-y-6`}>
                  {activeStep && (
                    <div className="flex flex-col items-center justify-center text-center">
                      {/* Sound Toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          initAudio();
                          setSoundEnabled(!soundEnabled);
                        }}
                        className={`mb-4 px-3 py-1 rounded-full text-[10px] font-bold font-mono tracking-wider border transition-all flex items-center gap-1.5 ${
                          soundEnabled
                            ? theme === "dark"
                              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20"
                              : "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                            : theme === "dark"
                              ? "bg-gray-950 border-gray-800 text-gray-500 hover:bg-gray-900 hover:text-gray-450"
                              : "bg-gray-100 border-gray-200 text-gray-500 hover:bg-gray-200"
                        }`}
                        title={soundEnabled ? "Mute alert sounds" : "Unmute alert sounds"}
                      >
                        {soundEnabled ? (
                          <>
                            <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
                            <span>SOUNDS ENABLED</span>
                          </>
                        ) : (
                          <>
                            <VolumeX className="w-3.5 h-3.5 text-gray-400" />
                            <span>SOUNDS MUTED</span>
                          </>
                        )}
                      </button>

                      {/* Timer Display */}
                      {(() => {
                        let timerColorClass = "";
                        if (timerSeconds < 0) {
                          timerColorClass = "text-red-500 drop-shadow-[0_0_15px_rgba(239,68,68,0.25)] animate-pulse";
                        } else if (timerSeconds <= 15) {
                          timerColorClass = "text-amber-500 drop-shadow-[0_0_15px_rgba(245,158,11,0.25)]";
                        } else {
                          timerColorClass = theme === "dark"
                            ? "text-sky-400 drop-shadow-[0_0_15px_rgba(56,189,248,0.15)]"
                            : "text-sky-600 drop-shadow-[0_0_15px_rgba(2,132,199,0.15)]";
                        }
                        return (
                          <div className={`font-mono text-5xl md:text-6xl font-bold tracking-widest tabular-nums mb-4 transition-colors duration-300 ${timerColorClass}`}>
                            {formatTime(timerSeconds)}
                          </div>
                        );
                      })()}

                      {/* Timer Control Buttons */}
                      <div className="flex items-center gap-3">
                        {/* Adjust Minutes Subtract */}
                        <button
                          onClick={() => {
                            initAudio();
                            adjustTimer(-60);
                          }}
                          disabled={timerSeconds < 60}
                          className={`p-2.5 rounded-full border transition-colors disabled:opacity-30 disabled:pointer-events-none ${theme === "dark" ? "bg-gray-950 hover:bg-gray-900 border-gray-900 text-gray-500 hover:text-gray-300" : "bg-[#fbfaf7] hover:bg-gray-100 border-gray-200 text-gray-500 hover:text-gray-750"}`}
                          title="Subtract 1 Minute"
                        >
                          <Minus className="w-4 h-4" />
                        </button>

                        {/* Play / Pause Toggle */}
                        <button
                          onClick={() => {
                            initAudio();
                            setTimerActive(!timerActive);
                          }}
                          className={`px-6 py-2.5 rounded-full font-mono font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 border ${
                            timerActive
                              ? "bg-[#18120e] text-amber-500 border-amber-500/30 hover:border-amber-500/50"
                              : "bg-amber-500 text-black hover:bg-amber-400 border-transparent shadow-lg shadow-amber-500/10"
                          }`}
                        >
                          {timerActive ? (
                            <>
                              <Pause className="w-3.5 h-3.5 fill-current" />
                              <span>Pause Timer</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Start Timer</span>
                            </>
                          )}
                        </button>

                        {/* Adjust Minutes Add */}
                        <button
                          onClick={() => {
                            initAudio();
                            adjustTimer(60);
                          }}
                          className={`p-2.5 rounded-full border transition-colors ${theme === "dark" ? "bg-gray-950 hover:bg-gray-900 border-gray-900 text-gray-500 hover:text-gray-300" : "bg-[#fbfaf7] hover:bg-gray-100 border-gray-200 text-gray-500 hover:text-gray-750"}`}
                          title="Add 1 Minute"
                        >
                          <Plus className="w-4 h-4" />
                        </button>

                        {/* Reset current step timer */}
                        <button
                          onClick={() => {
                            initAudio();
                            resetTimer();
                          }}
                          className={`p-2.5 rounded-full border transition-colors ${theme === "dark" ? "bg-gray-950 hover:bg-gray-900 border-gray-900 text-gray-500 hover:text-gray-300" : "bg-[#fbfaf7] hover:bg-gray-100 border-gray-200 text-gray-500 hover:text-gray-750"}`}
                          title="Reset Step Timer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Complete Step Trigger Button */}
                  {activeStep && (
                    <button
                      type="button"
                      onClick={() => toggleStepCompleted(activeStepIndex)}
                      className={`w-full py-3.5 rounded-xl text-white border font-bold font-mono text-xs tracking-widest uppercase transition-all flex items-center justify-center gap-2 ${
                        activeStep.completed
                          ? theme === "dark" ? "bg-gray-900 border-gray-800 text-gray-500 cursor-not-allowed" : "bg-gray-200 border-gray-300 text-gray-400 cursor-not-allowed"
                          : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border-transparent shadow-lg shadow-emerald-950/20"
                      }`}
                    >
                      <CheckCircle className="w-4 h-4" />
                      <span>{activeStep.completed ? "Step Checked Off" : "Complete this step & next"}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Steps Overview (5 cols) */}
              <div className="lg:col-span-5 space-y-6">
                {/* Clutch Encouragement Quote */}
                {focusEncouragement && (
                  <div className={`border-l-4 border-amber-500/40 rounded-r-xl p-4 shadow-md transition-colors ${theme === "dark" ? "bg-[#0f1218]" : "bg-amber-50/50 border border-amber-200/20"}`}>
                    <p className={`text-xs italic leading-relaxed ${theme === "dark" ? "text-gray-400" : "text-gray-750"}`}>
                      " {focusEncouragement} "
                    </p>
                    <span className="text-[9px] font-mono font-bold text-amber-500 uppercase tracking-widest block mt-2 text-right">
                      — CLUTCH COUNSEL
                    </span>
                  </div>
                )}

                {/* Checklist Container */}
                <div className={`border rounded-2xl p-5 md:p-6 shadow-xl space-y-4 transition-all duration-200 ${theme === "dark" ? "bg-[#0b0e14] border-gray-900" : "bg-white border-gray-200"}`}>
                  <div className={`flex items-center justify-between border-b pb-3 ${theme === "dark" ? "border-gray-900" : "border-gray-100"}`}>
                    <h3 className={`text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 ${theme === "dark" ? "text-white" : "text-gray-900"}`}>
                      <ListTodo className="w-4 h-4 text-amber-400" />
                      <span>Micro-Action Checklist</span>
                    </h3>
                    <span className="text-[10px] font-mono text-gray-500">
                      Select step to swap focus
                    </span>
                  </div>

                  <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                    {focusSteps.map((s, idx) => {
                      const isActive = idx === activeStepIndex;
                      return (
                        <div
                          key={idx}
                          className={`group border rounded-xl p-3.5 flex items-start gap-3 transition-all duration-300 ${
                            isActive
                              ? theme === "dark" ? "bg-[#18130e] border-amber-500/30 shadow-md shadow-amber-500/5" : "bg-amber-50/50 border-amber-500/30 shadow-sm"
                              : s.completed
                              ? theme === "dark" ? "bg-[#06080b]/40 border-gray-900/60 opacity-60" : "bg-gray-50 opacity-60 border-gray-100"
                              : theme === "dark" ? "bg-[#0c0f14] border-gray-900 hover:border-gray-800" : "bg-[#fbfaf7] border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          {/* Checkbox */}
                          <button
                            type="button"
                            onClick={() => toggleStepCompleted(idx)}
                            className="mt-0.5 shrink-0 hover:scale-110 transition-transform"
                          >
                            {s.completed ? (
                              <CheckCircle className="w-4 h-4 text-emerald-400 fill-emerald-500/10" />
                            ) : (
                              <div className={`w-4 h-4 rounded border transition-colors ${theme === "dark" ? "border-gray-700 hover:border-gray-500" : "border-gray-300 hover:border-gray-400"}`} />
                            )}
                          </button>

                          {/* Info area - Click to select focus */}
                          <div
                            onClick={() => selectActiveStep(idx)}
                            className="flex-1 cursor-pointer"
                          >
                            <p className={`text-xs font-medium leading-relaxed transition-all ${
                              s.completed 
                                ? "line-through text-gray-500" 
                                : theme === "dark" ? "text-gray-200" : "text-gray-800"
                            }`}>
                              {s.step}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1.5">
                              <span className={`text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border ${theme === "dark" ? "text-gray-500 bg-gray-950 border-gray-900" : "text-gray-500 bg-gray-100 border-gray-200"}`}>
                                {s.duration_mins}m Allocation
                              </span>
                              {isActive && (
                                <span className="text-[9px] font-mono text-amber-400 font-bold uppercase tracking-wider animate-pulse">
                                  ● FOCUSING
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

            </div>
          )}
        </main>

        {/* Celebration / Done Overlay Modal */}
        {showDoneModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className={`border rounded-3xl max-w-md w-full p-6 md:p-8 text-center shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-300 ${theme === "dark" ? "bg-[#0b0e14] border-gray-900 text-white" : "bg-white border-gray-200 text-gray-900"}`}>
              {/* Confetti or glow backplate */}
              <div className="absolute inset-0 bg-gradient-to-b from-emerald-500/10 to-transparent pointer-events-none" />
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

              <div className="space-y-6 relative z-10">
                <div className="inline-flex p-4 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/20">
                  <Trophy className="w-10 h-10 animate-bounce" />
                </div>

                <div className="space-y-2">
                  <h2 className="text-xl font-extrabold font-mono uppercase tracking-wider text-emerald-400">
                    Shattered Paralysis!
                  </h2>
                  <p className={`text-xs uppercase font-mono ${theme === "dark" ? "text-gray-400" : "text-gray-500"}`}>
                    Completed: {focusItem?.task}
                  </p>
                </div>

                <p className={`text-sm leading-relaxed italic p-4 rounded-xl border ${theme === "dark" ? "bg-black/20 border-gray-900 text-gray-300" : "bg-gray-50 border-gray-200 text-gray-700"}`}>
                  "{focusEncouragement || 'Absolute victory. You completely bypassed anxiety by slicing the challenge into executable action.'}"
                </p>

                <div className="space-y-3 pt-2">
                  {focusQueueIndex + 1 < focusQueue.length ? (
                    <button
                      onClick={() => {
                        const nextIndex = focusQueueIndex + 1;
                        setFocusQueueIndex(nextIndex);
                        const nextItem = focusQueue[nextIndex];
                        handleStartFocus(nextItem, focusQueue, nextIndex);
                      }}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 hover:from-emerald-400 hover:to-teal-400 text-black font-bold font-mono text-xs tracking-widest uppercase transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 animate-pulse"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>Rescue Next Task ({focusQueueIndex + 2} of {focusQueue.length})</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setFocusItem(null);
                        setShowDoneModal(false);
                        setFocusQueue([]);
                        setFocusQueueIndex(0);
                      }}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-bold font-mono text-xs tracking-widest uppercase transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
                    >
                      <Award className="w-4 h-4" />
                      <span>All Rescued! Return to Triage</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <footer className={`relative z-10 border-t py-4 text-center text-[10px] ${theme === "dark" ? "border-gray-950 bg-[#040608] text-gray-600" : "border-gray-200 bg-white text-gray-500"}`}>
          <p>© 2026 Clutch — Emergency Triage Focus Mode.</p>
        </footer>
      </div>
    );
  }

  const filteredHistory = history.filter((session) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    const matchInput = session.inputText.toLowerCase().includes(query);
    const matchTasks = session.result?.triage?.some((item) => 
      item.task.toLowerCase().includes(query)
    ) || false;
    return matchInput || matchTasks;
  });

  return (
    <div className={`min-h-screen ${theme === "dark" ? "bg-warmblack text-cream" : "bg-warmwhite text-darkslate"} font-sans selection:bg-amber-500/30 selection:text-white flex flex-col justify-between transition-colors duration-200`}>
      
      {/* Subtle overlay canvas for canvas confetti particles */}
      {showDefusedBanner && (
        <canvas
          ref={canvasRef}
          className="fixed inset-0 pointer-events-none z-[9999] w-full h-full"
        />
      )}

      {/* Top reassuring banner with Theme Toggle and Sidebar Toggle */}
      <div className={`border-b ${theme === "dark" ? "border-stone-800 bg-[#1C1816] text-cream/70" : "border-stone-200 bg-[#FFFDF9] text-darkslate/70"} px-4 py-2 text-xs font-medium tracking-wide flex items-center justify-between gap-2 transition-colors duration-200`}>
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className={`p-1.5 rounded-lg border transition-all flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wider uppercase ${
            theme === "dark" 
              ? "border-stone-850 bg-warmblack/40 hover:bg-stone-900 text-cream/70 hover:text-cream" 
              : "border-stone-200 bg-white hover:bg-stone-50 text-darkslate/70 hover:text-darkslate"
          }`}
          title="Toggle triage history sidebar"
        >
          <History className="w-3.5 h-3.5 text-amber-500" />
          <span className="hidden sm:inline">History ({history.length})</span>
        </button>

        <div className="flex items-center gap-1.5 mx-auto font-sans">
          <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
          <span className="hidden md:inline">Don't panic. Take a deep breath. We'll sort through this together.</span>
          <span className="md:hidden">Deep breath. Let's solve this.</span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className={`p-1.5 rounded-lg border transition-colors shrink-0 ${
            theme === "dark" 
              ? "border-stone-850 bg-warmblack/40 hover:bg-stone-900 text-cream/70 hover:text-cream" 
              : "border-stone-200 bg-white hover:bg-stone-50 text-darkslate/70 hover:text-darkslate"
          }`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        >
          {theme === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-500" /> : <Moon className="w-3.5 h-3.5 text-amber-500" />}
        </button>
      </div>

      {/* Main dual-pane workspace layout */}
      <div className="flex-grow flex relative overflow-hidden">
        
        {/* Mobile sidebar overlay backdrop */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Left edge thin toggle button */}
        {!sidebarOpen && (
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className={`absolute left-0 top-1/2 -translate-y-1/2 z-40 py-4 px-1 rounded-r-xl border-y border-r transition-all duration-300 shadow-md flex flex-col items-center gap-2 group ${
              theme === "dark"
                ? "bg-[#181513] border-stone-850 text-cream/60 hover:text-amber-400 hover:bg-stone-900"
                : "bg-[#FAF6F0] border-stone-200 text-darkslate/60 hover:text-amber-600 hover:bg-stone-50"
            }`}
            title="Open triage history sidebar"
          >
            <History className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition-transform" />
            <span className="text-[8px] font-bold font-mono tracking-widest uppercase [writing-mode:vertical-lr]">HISTORY</span>
          </button>
        )}

        {/* Collapsible Triage History Sidebar */}
        <aside 
          className={`absolute inset-y-0 left-0 z-40 w-80 h-full flex flex-col border-r transition-all duration-300 ease-in-out shrink-0
            ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
            ${theme === "dark" ? "bg-[#181513] border-stone-850 text-cream" : "bg-[#FAF6F0] border-stone-200 text-darkslate"}
          `}
        >
          {/* Sidebar Header */}
          <div className={`p-4 border-b flex items-center justify-between shrink-0 ${theme === "dark" ? "border-stone-850" : "border-stone-200"}`}>
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-bold font-mono tracking-wider uppercase">Triage History</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActiveSessionId(null);
                  setPrompt("");
                  setResult(null);
                  setCompletedTasks([]);
                  setSelectedTasks([]);
                  setFocusQueue([]);
                  setFocusQueueIndex(0);
                  setFocusItem(null);
                  setShowDefusedBanner(false);
                  setHasCelebratedAllDone(false);
                  showToast("✨ Started a fresh triage session.");
                }}
                className={`p-1.5 rounded-lg border transition-colors flex items-center gap-1 text-[10px] font-bold font-mono tracking-wider uppercase shrink-0 ${
                  theme === "dark"
                    ? "border-stone-800 hover:border-amber-500 hover:text-amber-400 bg-warmblack/60"
                    : "border-stone-250 hover:border-amber-500 hover:text-amber-600 bg-white"
                }`}
                title="Start a fresh triage session"
              >
                <Plus className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">New Run</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className={`p-1.5 rounded ${theme === "dark" ? "hover:bg-stone-800 text-cream/75" : "hover:bg-stone-100 text-darkslate/75"}`}
                title="Close sidebar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search box */}
          <div className={`p-4 border-b shrink-0 ${theme === "dark" ? "border-stone-850" : "border-stone-200"}`}>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
              <input
                type="text"
                placeholder="Search history..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border focus:outline-none focus:ring-1 focus:ring-amber-500/50 transition-all ${
                  theme === "dark" 
                    ? "bg-warmblack border-stone-800 text-cream placeholder-cream/40" 
                    : "bg-white border-stone-200 text-darkslate placeholder-darkslate/40"
                }`}
              />
            </div>
          </div>

          {/* Sessions List */}
          <div className="flex-grow overflow-y-auto p-2 space-y-2">
            {filteredHistory.length === 0 ? (
              <div className="text-center py-12 px-4 space-y-2">
                <p className="text-xs text-gray-500 italic">
                  {searchQuery ? "No matching sessions." : "No triage sessions yet."}
                </p>
                {!searchQuery && (
                  <p className="text-[10px] text-gray-500 leading-relaxed max-w-[200px] mx-auto">
                    Your runs will appear here automatically with their task list progress.
                  </p>
                )}
              </div>
            ) : (
              filteredHistory.map((session) => {
                const isSelected = activeSessionId === session.id;
                const formattedDate = new Date(session.timestamp).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit"
                });
                const previewText = session.inputText.length > 60 
                  ? session.inputText.slice(0, 60) + "..." 
                  : session.inputText;
                
                const totalTasks = session.result?.triage?.length || 0;
                const doneTasks = session.completedTasks ? session.completedTasks.length : 0;
                const isAllCompleted = totalTasks > 0 && doneTasks === totalTasks;

                return (
                  <div
                    key={session.id}
                    onClick={() => loadSession(session)}
                    className={`group flex items-start justify-between gap-2 p-3 rounded-xl cursor-pointer transition-all duration-200 border text-left relative ${
                      isSelected
                        ? theme === "dark"
                          ? "bg-amber-500/10 border-amber-500/25 text-amber-400"
                          : "bg-amber-500/5 border-amber-500/25 text-amber-600 shadow-sm"
                        : theme === "dark"
                        ? "bg-warmblack/20 border-transparent hover:bg-warmblack/50 text-cream/70 hover:text-cream"
                        : "bg-white/60 border-transparent hover:bg-white text-darkslate/70 hover:text-darkslate"
                    }`}
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-semibold text-gray-500 font-mono tracking-tight">
                          {formattedDate}
                        </span>
                        <span className={`text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 ${
                          isAllCompleted
                            ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                            : "bg-amber-500/10 text-amber-600 border border-amber-500/20"
                        }`}>
                          {doneTasks}/{totalTasks} done
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed font-medium break-words font-sans">
                        {previewText}
                      </p>
                    </div>
                    
                    {/* Delete button (hover/focus shown) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSession(session.id);
                      }}
                      className={`p-1 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-red-500/10 hover:text-red-500 transition-all self-center shrink-0 ${
                        theme === "dark" ? "text-gray-500" : "text-gray-400"
                      }`}
                      title="Delete session"
                    >
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Sidebar Footer with Clear All */}
          {history.length > 0 && (
            <div className={`p-4 border-t shrink-0 ${theme === "dark" ? "border-stone-850" : "border-stone-200"}`}>
              <button
                type="button"
                onClick={clearAllHistory}
                className={`w-full py-2 text-xs font-bold font-mono tracking-wider uppercase rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-colors flex items-center justify-center gap-1.5`}
              >
                <Trash className="w-3.5 h-3.5" />
                <span>Clear All History</span>
              </button>
            </div>
          )}
        </aside>

        {/* Main scrollable body area */}
        <div className="flex-grow overflow-y-auto flex flex-col justify-between min-w-0">
          <main className="max-w-4xl w-full mx-auto px-4 py-8 md:py-12 flex-grow flex flex-col justify-center">
        
        {/* Header / Brand identity */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-amber-500/10 border border-amber-500/25 rounded-full text-amber-500 text-[10px] font-mono mb-4 tracking-widest uppercase">
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>EMERGENCY TRIAGE SYSTEM</span>
          </div>
          <h1 className={`text-4xl md:text-5xl font-extrabold tracking-tight font-display mb-2 ${theme === "dark" ? "text-cream" : "text-darkslate"}`}>
            CLUTCH
          </h1>
          <p className={`text-sm md:text-base max-w-md mx-auto leading-relaxed ${theme === "dark" ? "text-cream/70" : "text-darkslate/75"}`}>
            Your last-minute rescue agent. Spill your messy thoughts or voice panic; Clutch ranks by consequence, acts immediately.
          </p>
        </div>

        {/* Success / Info Toast Alert */}
        {successMessage && (
          <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg shadow-2xl flex items-center gap-3 animate-bounce border ${theme === "dark" ? "bg-[#1C1816] border-amber-500/30 text-amber-500" : "bg-white border-amber-200 text-amber-700"}`}>
            <CheckCircle className="w-5 h-5 text-amber-500 shrink-0" />
            <span className="text-sm font-medium">{successMessage}</span>
          </div>
        )}

        {/* Interactive Controls & Input Card */}
        <div className={`border rounded-2xl p-5 md:p-6 shadow-xl mb-8 relative overflow-hidden transition-colors duration-200 ${theme === "dark" ? "bg-[#1C1816] border-stone-800" : "bg-white border-stone-200"}`}>
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl pointer-events-none"></div>
          
          <form onSubmit={handleTriage} className="space-y-5">
            {/* Rescue mode and control triggers */}
            <div className={`flex flex-wrap items-center justify-between gap-4 border-b pb-4 ${theme === "dark" ? "border-stone-850" : "border-stone-150"}`}>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] uppercase font-mono font-bold tracking-widest ${theme === "dark" ? "text-cream/50" : "text-darkslate/50"}`}>TRIAGE LEVEL:</span>
                <button
                  type="button"
                  id="btn-rescue-mode"
                  onClick={() => {
                    setRescueMode(!rescueMode);
                    showToast(rescueMode ? "Standard triage mode active." : "🚨 RESCUE MODE ARMED! Preparing high-impact prompt.");
                  }}
                  className={`relative flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-bold font-mono tracking-widest uppercase transition-all duration-300 ${
                    rescueMode
                      ? "bg-red-500 text-white shadow-lg shadow-red-500/20 border border-red-400 animate-pulse-ring"
                      : theme === "dark"
                      ? "bg-warmblack text-cream/60 border border-stone-800 hover:border-red-900/55 hover:text-red-400"
                      : "bg-white text-darkslate/60 border border-stone-200 hover:border-red-300 hover:text-red-500"
                  }`}
                >
                  <AlertOctagon className={`w-3.5 h-3.5 ${rescueMode ? "animate-spin" : ""}`} />
                  <span>RESCUE MODE</span>
                </button>
              </div>

              {/* Quick sample dumps to immediately test the system */}
              <div className="flex items-center gap-2 text-xs">
                <span className={`font-mono font-bold text-[10px] uppercase tracking-widest ${theme === "dark" ? "text-cream/50" : "text-darkslate/50"}`}>QUICK TEST:</span>
                <button
                  type="button"
                  onClick={() => loadPreset("I'm supposed to submit my team progress update deck by 1 PM but I spent all morning debuging a minor visual issue instead. My boss is extremely strict about visual decks.", true)}
                  className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider rounded border transition-colors ${theme === "dark" ? "bg-warmblack/50 hover:bg-warmblack border-stone-800 text-cream/70 hover:text-cream" : "bg-stone-50 hover:bg-stone-100 border-stone-250 text-darkslate/70 hover:text-darkslate"}`}
                >
                  Deck Panic
                </button>
                <button
                  type="button"
                  onClick={() => loadPreset("My rent is past due, my landlord threatens fees if not paid by 5pm. Also, I have a code rewrite due tomorrow and I haven't started. I tend to procrastinate under pressure.", false)}
                  className={`px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider rounded border transition-colors ${theme === "dark" ? "bg-warmblack/50 hover:bg-warmblack border-stone-800 text-cream/70 hover:text-cream" : "bg-stone-50 hover:bg-stone-100 border-stone-250 text-darkslate/70 hover:text-darkslate"}`}
                >
                  Rent & Code
                </button>
              </div>
            </div>

            {/* Main Message Dump Input */}
            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Spill everything. 'I have a project due at midnight, three unanswered emails, I am starting late as usual, plus I'm supposed to meet someone at 6 PM...'"
                rows={4}
                className={`w-full border focus:border-amber-500/50 rounded-xl py-3.5 pl-4 pr-14 text-sm leading-relaxed outline-none transition-all resize-none ${theme === "dark" ? "bg-warmblack border-stone-800 text-cream placeholder-cream/40" : "bg-white border-stone-200 text-darkslate placeholder-darkslate/40"}`}
              />
              
              {/* Voice Trigger Button inside textarea */}
              <button
                type="button"
                id="btn-voice-input"
                onClick={toggleRecording}
                className={`absolute bottom-3 right-3 p-3 rounded-full transition-all ${
                  isRecording
                    ? "bg-red-500 text-white animate-pulse"
                    : theme === "dark" ? "bg-stone-900 hover:bg-amber-500/10 text-cream/70 hover:text-amber-400 border border-stone-800" : "bg-stone-50 hover:bg-amber-500/15 text-darkslate/70 hover:text-amber-500 border border-stone-200"
                }`}
                title={speechSupported ? "Record Voice Dump" : "Simulate speech dump input"}
              >
                {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>

            {/* Action buttons under input */}
            <div className="flex items-center justify-between gap-4 pt-1">
              <div className={`text-[10px] flex items-center gap-1 font-mono uppercase tracking-wider ${theme === "dark" ? "text-cream/50" : "text-darkslate/50"}`}>
                <Info className="w-3.5 h-3.5" />
                <span>Supports natural voice speech or text dumps.</span>
              </div>

              <div className="flex items-center gap-2">
                {prompt && (
                  <button
                    type="button"
                    onClick={() => setPrompt("")}
                    className={`px-4 py-2 text-[10px] font-mono uppercase tracking-wider transition-colors ${theme === "dark" ? "text-cream/70 hover:text-cream" : "text-darkslate/70 hover:text-darkslate"}`}
                  >
                    Clear
                  </button>
                )}
                
                <button
                  type="submit"
                  id="btn-submit-panic"
                  disabled={loading || !prompt.trim()}
                  className={`px-5 py-2.5 rounded-xl font-bold font-mono tracking-wider text-xs flex items-center gap-2 transition-all ${
                    !prompt.trim()
                      ? theme === "dark" ? "bg-stone-900 text-cream/30 cursor-not-allowed border border-transparent" : "bg-stone-100 text-darkslate/30 cursor-not-allowed border border-transparent"
                      : rescueMode
                      ? "bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-500/20 border border-red-500"
                      : theme === "dark" ? "bg-amber-500 hover:bg-amber-400 text-warmblack shadow-lg shadow-amber-500/10 border border-amber-400" : "bg-amber-500 hover:bg-amber-400 text-black shadow-lg shadow-amber-500/10 border border-amber-400"
                  }`}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>TRIAGING...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 fill-current" />
                      <span>TRIAGE MY PANIC</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Loading breath visualizer */}
        {loading && (
          <div className={`border rounded-2xl p-8 text-center space-y-6 animate-pulse transition-colors duration-200 ${theme === "dark" ? "bg-[#1C1816] border-stone-800" : "bg-white border-stone-200"}`}>
            <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 bg-amber-500/10 rounded-full animate-ping"></div>
              <div className="w-12 h-12 bg-amber-500/20 rounded-full flex items-center justify-center border border-amber-500/40">
                <Loader2 className="w-6 h-6 text-amber-500 animate-spin" />
              </div>
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h3 className={`font-semibold text-base font-display ${theme === "dark" ? "text-cream" : "text-darkslate"}`}>Deep breaths. Clutch is on it.</h3>
              <p className={`text-xs leading-relaxed ${theme === "dark" ? "text-cream/70" : "text-darkslate/75"}`}>
                We are scanning your dump, weighing consequences, and mapping an absolute minimum-viable path to survival. Hang tight.
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-950/20 border border-red-900/50 rounded-xl p-4 text-sm text-red-300 flex items-start gap-3 mb-8">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Rescue Interrupted</p>
              <p className="text-red-400/90 text-xs">{error}</p>
              <button
                onClick={handleTriage}
                className="mt-2 text-xs text-red-300 underline flex items-center gap-1 hover:text-white"
              >
                <RefreshCw className="w-3 h-3" /> Retry triage
              </button>
            </div>
          </div>
        )}

        {/* Results Area */}
        {result && (() => {
          const totalRescued = result.triage.length;
          const completedCount = result.triage.filter(item => completedTasks.includes(item.task)).length;
          const rescuePercentage = totalRescued > 0 ? (completedCount / totalRescued) * 100 : 0;

          return (
            <div className="space-y-6">

              {/* Panic Defused Celebratory Moment */}
              {showDefusedBanner && (
                <div className={`relative overflow-hidden border-2 rounded-2xl p-6 shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-top-4 ${
                  theme === "dark" 
                    ? "bg-gradient-to-br from-[#0f1d18] to-[#0a0d10] border-emerald-500/30 shadow-[0_0_30px_rgba(16,185,129,0.15)]" 
                    : "bg-gradient-to-br from-emerald-50 to-white border-emerald-200 shadow-[0_0_30px_rgba(16,185,129,0.1)]"
                }`}>
                  {/* Glowing background radial accent */}
                  <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16" />
                  
                  <div className="flex items-start justify-between gap-4 relative z-10">
                    <div className="flex items-start gap-4">
                      <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl mt-0.5 shrink-0 border border-emerald-500/20 animate-bounce">
                        <Trophy className="w-6 h-6 text-emerald-400" />
                      </div>
                      <div className="space-y-1.5">
                        <span className="text-[10px] uppercase font-mono font-bold text-emerald-500 tracking-widest bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                          ★ Panic Defused ★
                        </span>
                        <h2 className={`text-lg md:text-xl font-black tracking-tight ${theme === "dark" ? "text-cream" : "text-darkslate"}`}>
                          Crisis averted — you went from drowning to done.
                        </h2>
                        <p className={`text-xs md:text-sm leading-relaxed ${theme === "dark" ? "text-cream/70" : "text-darkslate/75"}`}>
                          Excellent execution. Every single high-consequence threat has been successfully neutralized and resolved. The chaos is officially quiet. Take a deep breath and a well-deserved break.
                        </p>
                      </div>
                    </div>
                    
                    <button
                      type="button"
                      onClick={() => setShowDefusedBanner(false)}
                      className={`p-1.5 rounded-lg transition-colors -mr-1.5 -mt-1.5 ${
                        theme === "dark" 
                          ? "text-gray-500 hover:text-white hover:bg-gray-800" 
                          : "text-gray-400 hover:text-gray-900 hover:bg-gray-100"
                      }`}
                      title="Close celebration"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
              
              {/* Agent urgent directive statement */}
              <div className={`border-l-4 border-amber-500/80 rounded-r-xl p-4 shadow-md transition-colors duration-200 ${theme === "dark" ? "bg-[#1C1816]" : "bg-amber-50/50 border border-amber-200/20"}`}>
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-amber-500/10 text-amber-500 rounded mt-0.5 shrink-0">
                    <Zap className="w-4 h-4 fill-current" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-mono font-bold text-amber-500 tracking-widest">
                        {result.rescue_mode ? "🚨 RESCUE DIRECTIVE" : "⚡ CLUTCH ASSESSMENT"}
                      </span>
                      {result.rescue_mode && (
                        <span className="bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] font-bold uppercase font-mono px-1.5 py-0.5 rounded">
                          RESCUE MODE ACTIVE
                        </span>
                      )}
                    </div>
                    <p className={`text-sm md:text-base font-medium italic leading-relaxed ${theme === "dark" ? "text-cream" : "text-darkslate"}`}>
                      "{result.agent_message}"
                    </p>
                  </div>
                </div>
              </div>

              {/* Progress Bar showing rescues completed */}
              <div className={`border rounded-2xl p-5 shadow-xl space-y-3 transition-colors duration-200 ${theme === "dark" ? "bg-[#1C1816] border-stone-800" : "bg-white border-stone-200"}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-emerald-400 animate-bounce" />
                    <span className={`text-[10px] uppercase font-mono font-bold tracking-widest ${theme === "dark" ? "text-cream" : "text-darkslate"}`}>
                      Rescue Mission Progress
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded">
                    {completedCount} of {totalRescued} rescued ({Math.round(rescuePercentage)}%)
                  </span>
                </div>

                {/* Progress track */}
                <div className={`w-full rounded-full h-3 overflow-hidden flex border ${theme === "dark" ? "bg-warmblack border-stone-850" : "bg-gray-100 border-gray-200"}`}>
                  <div
                    className="bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 h-full rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                    style={{ width: `${rescuePercentage}%` }}
                  />
                </div>

                <p className={`text-[11px] italic ${theme === "dark" ? "text-cream/70" : "text-darkslate/65"}`}>
                  {rescuePercentage === 100 
                    ? "🎉 Incredible! Every single threat has been beautifully dismantled. Chaos resolved." 
                    : "Tip: Mark tasks done directly on the table to strike them through, or run Focus Mode on your selected stack."}
                </p>
              </div>

              {/* Table List header */}
              <div className={`flex items-center justify-between text-[10px] uppercase font-mono font-bold tracking-widest px-1 ${theme === "dark" ? "text-cream/50" : "text-darkslate/50"}`}>
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-red-500" />
                  Triage Table (Sorted by Consequence Score)
                </span>
                <span>{result.triage.length} Items Listed</span>
              </div>

              {/* Selectable Table Container */}
              <div className={`border rounded-2xl overflow-hidden shadow-2xl transition-colors duration-200 ${theme === "dark" ? "bg-warmblack border-stone-800" : "bg-white border-stone-200"}`}>
                
                {/* Table top control bar */}
                <div className={`p-4 border-b flex flex-wrap items-center justify-between gap-4 transition-colors duration-200 ${theme === "dark" ? "bg-[#1C1816] border-stone-850" : "bg-white border-stone-150"}`}>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] uppercase font-mono font-bold tracking-widest ${theme === "dark" ? "text-cream/50" : "text-darkslate/60"}`}>
                      Selected: {selectedTasks.length} of {result.triage.length}
                    </span>
                  </div>

                  {/* Focus on Selected Button */}
                  <button
                    type="button"
                    onClick={() => {
                      const selectedItems = result.triage.filter(item => selectedTasks.includes(item.task));
                      handleStartQueueFocus(selectedItems);
                    }}
                    disabled={selectedTasks.length === 0}
                    className={`px-4 py-2 rounded-xl text-[10px] font-bold font-mono tracking-widest uppercase transition-all flex items-center gap-2 border ${
                      selectedTasks.length === 0
                        ? theme === "dark" ? "bg-stone-900 text-cream/30 border-transparent cursor-not-allowed" : "bg-stone-100 text-darkslate/30 border-transparent cursor-not-allowed"
                        : "bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 hover:from-amber-400 hover:to-orange-400 text-black shadow-lg shadow-amber-500/10 border-transparent font-extrabold animate-pulse"
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 fill-current animate-bounce" />
                    <span>Focus on Selected ({selectedTasks.length})</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className={`border-b text-[10px] font-mono uppercase tracking-widest ${theme === "dark" ? "border-stone-850 bg-warmblack/55 text-cream/60" : "border-stone-200 bg-[#FFFDF9] text-darkslate/60"}`}>
                        {/* Select All Checkbox Column */}
                        <th className="py-3 px-4 w-12 text-center">
                          <input
                            type="checkbox"
                            checked={selectedTasks.length === result.triage.length && result.triage.length > 0}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedTasks(result.triage.map(item => item.task));
                              } else {
                                setSelectedTasks([]);
                              }
                            }}
                            className={`rounded border text-amber-500 focus:ring-amber-500/30 w-4 h-4 cursor-pointer ${theme === "dark" ? "bg-[#141922] border-gray-800" : "bg-[#fbfaf7] border-gray-300"}`}
                            title="Select / Deselect All"
                          />
                        </th>
                        
                        {/* Title & Consequence Column */}
                        <th className="py-3 px-4 min-w-[280px]">Task Description & Consequence</th>
                        
                        {/* Heat Score Column */}
                        <th className="py-3 px-4 w-32 text-center">Heat Score</th>
                        
                        {/* Time Estimate Column */}
                        <th className="py-3 px-4 w-36">Est. Time</th>
                        
                        {/* Actions Column */}
                        <th className="py-3 px-4 text-right w-44">Action</th>
                      </tr>
                    </thead>
                    
                    <tbody className={`divide-y ${theme === "dark" ? "divide-gray-800/60" : "divide-gray-150"}`}>
                      {result.triage.map((item, index) => {
                        const isSelected = selectedTasks.includes(item.task);
                        const isCompleted = completedTasks.includes(item.task);
                        const styles = getHeatColorClasses(item.heat_score);
                        
                        return (
                          <tr
                            key={index}
                            className={`transition-colors duration-200 ${
                              isCompleted 
                                ? theme === "dark" ? "bg-[#080a0e]/40 opacity-75" : "bg-gray-50 opacity-75 text-gray-400"
                                : isSelected 
                                ? theme === "dark" ? "bg-[#18130e]/20 hover:bg-[#18130e]/30" : "bg-amber-50/40 hover:bg-amber-50/60"
                                : theme === "dark" ? "hover:bg-[#11141c]/50" : "hover:bg-gray-50"
                            }`}
                          >
                            {/* Select Checkbox */}
                            <td className="py-4 px-4 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {
                                  if (isSelected) {
                                    setSelectedTasks(prev => prev.filter(t => t !== item.task));
                                  } else {
                                    setSelectedTasks(prev => [...prev, item.task]);
                                  }
                                }}
                                className={`rounded border text-amber-500 focus:ring-amber-500/30 w-4 h-4 cursor-pointer ${theme === "dark" ? "bg-[#141922] border-gray-800" : "bg-[#fbfaf7] border-gray-300"}`}
                              />
                            </td>
                            
                            {/* Title & Consequence */}
                            <td className="py-4 px-4">
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  {/* Direct Status Toggle Checkbox */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isCompleted) {
                                        setCompletedTasks(prev => prev.filter(t => t !== item.task));
                                        showToast("Task marked as active.");
                                      } else {
                                        setCompletedTasks(prev => [...prev, item.task]);
                                        showToast("✨ Saved! Task marked as rescued.");
                                      }
                                    }}
                                    className={`p-1 rounded transition-colors ${theme === "dark" ? "hover:bg-gray-800 text-gray-500 hover:text-emerald-400" : "hover:bg-gray-100 text-gray-400 hover:text-emerald-600"}`}
                                    title={isCompleted ? "Mark active" : "Mark done"}
                                  >
                                    {isCompleted ? (
                                      <CheckSquare className="w-4 h-4 text-emerald-400 fill-emerald-500/10 animate-pulse" />
                                    ) : (
                                      <Square className="w-4 h-4 text-gray-600" />
                                    )}
                                  </button>
 
                                  <span className={`text-sm font-bold leading-tight transition-all ${
                                    isCompleted ? "line-through text-gray-500" : theme === "dark" ? "text-white" : "text-gray-950"
                                  }`}>
                                    {item.task}
                                  </span>
 
                                  {isCompleted && (
                                    <span className="inline-flex items-center gap-1 text-[9px] text-emerald-400 font-mono font-bold uppercase tracking-wider bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                      RESCUED
                                    </span>
                                  )}
                                </div>
                                
                                {/* Consequence reason statement */}
                                <p className={`text-xs ${isCompleted ? "text-gray-600" : styles.text} font-medium leading-relaxed max-w-xl px-2.5 py-1.5 rounded border ${theme === "dark" ? "bg-black/20 border-white/5" : "bg-white border-amber-200/40"}`}>
                                  <span className={`text-[9px] uppercase font-mono tracking-wider block mb-0.5 ${theme === "dark" ? "text-gray-500" : "text-gray-400"}`}>Consequence if missed:</span>
                                  {item.reason}
                                </p>
                                
                                {/* Immediate physical anchor step */}
                                {!isCompleted && (
                                  <p className={`text-[11px] font-sans italic ${theme === "dark" ? "text-gray-400" : "text-gray-600"}`}>
                                    <strong className="text-amber-500/80 font-mono text-[9px] uppercase tracking-wider not-italic">Immediate physical anchor:</strong> {item.next_action}
                                  </p>
                                )}
                              </div>
                            </td>
                            
                            {/* Heat Score */}
                            <td className="py-4 px-4 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold border font-mono ${styles.badge}`}>
                                  Heat: {item.heat_score}/10
                                </span>
                                <span className="relative flex h-1.5 w-1.5">
                                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${styles.pulse}`}></span>
                                  <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${styles.pulse}`}></span>
                                </span>
                              </div>
                            </td>
                            
                            {/* Time Estimate */}
                            <td className="py-4 px-4 whitespace-nowrap">
                              <div className={`flex items-center gap-1.5 text-xs font-mono ${theme === "dark" ? "text-gray-300" : "text-gray-700"}`}>
                                <Clock className="w-3.5 h-3.5 text-amber-500" />
                                <span>{item.real_time_estimate_mins} mins</span>
                              </div>
                            </td>
                            
                            {/* Actions Column with recommended tool triggers and the primary Do It Now button */}
                            <td className="py-4 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-2">
                                {/* Recommended tools */}
                                {item.recommended_tool === "calendar" && (
                                  <div className="flex items-center gap-1">
                                    <a
                                      href={buildGoogleCalendarUrl(item)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`p-1.5 rounded-lg border transition-colors ${theme === "dark" ? "bg-[#141922] hover:bg-gray-800 border-gray-800 text-gray-400 hover:text-amber-500" : "bg-[#fbfaf7] hover:bg-gray-100 border-gray-200 text-gray-500 hover:text-amber-600"}`}
                                      title="Add Calendar Block"
                                    >
                                      <CalendarIcon className="w-3.5 h-3.5 text-amber-500" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => handleActionClick(item)}
                                      className={`p-1.5 rounded-lg border text-[10px] font-mono font-medium transition-colors ${theme === "dark" ? "bg-[#141922] hover:bg-gray-800 border-gray-800 text-gray-400 hover:text-amber-500" : "bg-[#fbfaf7] hover:bg-gray-100 border-gray-200 text-gray-500 hover:text-amber-600"}`}
                                      title="Customize time / ICS download"
                                    >
                                      ICS
                                    </button>
                                  </div>
                                )}
                                {item.recommended_tool === "draft" && (
                                  <button
                                    type="button"
                                    onClick={() => handleActionClick(item)}
                                    className={`p-1.5 rounded-lg border transition-colors ${theme === "dark" ? "bg-[#141922] hover:bg-amber-500 hover:text-black border-amber-500/20 hover:border-amber-400 text-amber-400" : "bg-amber-50 hover:bg-amber-500 hover:text-white border-amber-200 hover:border-amber-400 text-amber-600"}`}
                                    title="Draft it for me"
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                {item.recommended_tool === "extension_email" && (
                                  <button
                                    type="button"
                                    onClick={() => handleActionClick(item)}
                                    className={`p-1.5 rounded-lg border transition-colors ${theme === "dark" ? "bg-[#141922] hover:bg-amber-500 hover:text-black border-amber-500/20 hover:border-amber-400 text-amber-400" : "bg-amber-50 hover:bg-amber-500 hover:text-white border-amber-200 hover:border-amber-400 text-amber-600"}`}
                                    title="Draft extension email"
                                  >
                                    <Mail className="w-3.5 h-3.5" />
                                  </button>
                                )}
 
                                {/* "Do it now" button */}
                                <button
                                  type="button"
                                  onClick={() => handleStartFocus(item)}
                                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold font-mono tracking-wide transition-all ${
                                    isCompleted
                                      ? theme === "dark" 
                                        ? "bg-[#111c18] text-emerald-400 border border-emerald-500/20 hover:bg-[#152a22]" 
                                        : "bg-emerald-50 text-emerald-600 border border-emerald-200 hover:bg-emerald-100/60"
                                      : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black shadow-sm shadow-amber-500/10"
                                  }`}
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>{isCompleted ? "Focus Again" : "Do It Now"}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()}
 
      </main>

      {/* Footer credit & help */}
      <footer className={`border-t py-6 text-center text-[10px] font-mono uppercase tracking-wider transition-colors duration-200 shrink-0 ${theme === "dark" ? "border-stone-850 bg-warmblack/70 text-cream/40" : "border-stone-200 bg-white text-darkslate/50"}`}>
        <p>© 2026 Clutch — emergency consequence-based panic triage.</p>
        <p className="mt-1">Built with Gemini 3.5 Flash for instant action recommendations.</p>
      </footer>

        </div> {/* Closing for Main scrollable body area */}
      </div> {/* Closing for Main dual-pane workspace layout */}
 
      {/* Dynamic Overlay Modal / Action Dialog Drawer */}
      {activeActionItem && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`border rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 transition-colors ${theme === "dark" ? "bg-[#1C1816] border-stone-800 text-cream" : "bg-white border-stone-200 text-darkslate"}`}>
            
            {/* Header of Action dialog */}
            <div className={`p-5 border-b flex items-center justify-between ${theme === "dark" ? "border-stone-850 bg-warmblack/30" : "border-gray-150 bg-gray-50/50"}`}>
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-500/10 text-amber-500 rounded">
                  {activeActionItem.recommended_tool === "calendar" ? (
                    <CalendarIcon className="w-4 h-4" />
                  ) : activeActionItem.recommended_tool === "extension_email" ? (
                    <Mail className="w-4 h-4" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className={`text-[10px] font-bold uppercase font-mono tracking-widest ${theme === "dark" ? "text-cream" : "text-darkslate"}`}>
                    {activeActionItem.recommended_tool === "calendar" 
                      ? "Calendar Rescue Block" 
                      : activeActionItem.recommended_tool === "extension_email" 
                      ? "Clutch Extension Email" 
                      : "Clutch Quick-Start Draft"}
                  </h3>
                  <p className={`text-xs mt-0.5 truncate max-w-[280px] ${theme === "dark" ? "text-gray-400" : "text-gray-550"}`}>
                    {activeActionItem.task}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveActionItem(null)}
                className={`p-1 rounded-lg transition-colors ${theme === "dark" ? "text-gray-400 hover:text-white hover:bg-gray-800" : "text-gray-500 hover:text-gray-950 hover:bg-gray-100"}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
 
            {/* Action Dialog Body */}
            <div className="p-5 space-y-4">
              
              {/* Draft tools flow */}
              {(activeActionItem.recommended_tool === "draft" || activeActionItem.recommended_tool === "extension_email") && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-medium ${theme === "dark" ? "text-gray-400" : "text-gray-500"}`}>Clutch has generated this draft to start your loop:</span>
                    {generatedDraft && (
                      <button
                        onClick={handleCopyDraft}
                        className="text-xs text-amber-400 hover:text-amber-300 font-bold font-mono flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded transition-colors"
                      >
                        {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedText ? "COPIED" : "COPY DRAFT"}</span>
                      </button>
                    )}
                  </div>
 
                  {actionLoading ? (
                    <div className={`border rounded-xl p-8 text-center text-sm space-y-3 ${theme === "dark" ? "bg-warmblack border-stone-850 text-cream/70" : "bg-stone-50 border-stone-200 text-darkslate/70"}`}>
                      <Loader2 className="w-6 h-6 text-amber-500 animate-spin mx-auto" />
                      <p>Drafting content based on your panic parameters...</p>
                    </div>
                  ) : (
                    <textarea
                      value={generatedDraft}
                      onChange={(e) => setGeneratedDraft(e.target.value)}
                      rows={10}
                      className={`w-full border focus:border-amber-500/50 rounded-xl p-3 text-xs leading-relaxed font-mono focus:outline-none resize-none ${theme === "dark" ? "bg-warmblack border-stone-850 text-cream/90" : "bg-[#FFFDFB] border-stone-200 text-darkslate"}`}
                    />
                  )}
 
                  <div className={`text-[10px] leading-relaxed p-3 rounded-lg border ${theme === "dark" ? "bg-black/10 border-stone-850/40 text-cream/60" : "bg-amber-50/20 border-amber-200/20 text-darkslate/70"}`}>
                    <strong>Rescue Strategy:</strong> Send this to clear communication lines with stakeholders. Getting a formal or mental extension breaks paralysis.
                  </div>
                </div>
              )}
 
              {/* Calendar tools flow */}
              {activeActionItem.recommended_tool === "calendar" && (
                <div className="space-y-4">
                  <p className={`text-xs leading-relaxed ${theme === "dark" ? "text-cream/70" : "text-darkslate/75"}`}>
                    Set aside a clear, focused slot in your calendar right now to complete this task. We've structured the event to match the consequence score.
                  </p>
 
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className={`text-[10px] uppercase font-mono tracking-wider block mb-1 ${theme === "dark" ? "text-cream/50" : "text-darkslate/50"}`}>
                        Pick Date
                      </label>
                      <input
                        type="date"
                        value={calendarDate}
                        onChange={(e) => setCalendarDate(e.target.value)}
                        className={`w-full border rounded-lg p-2.5 text-xs focus:outline-none focus:border-amber-500/40 ${theme === "dark" ? "bg-warmblack border-stone-850 text-cream" : "bg-white border-stone-200 text-darkslate"}`}
                      />
                    </div>
                    <div>
                      <label className={`text-[10px] uppercase font-mono tracking-wider block mb-1 ${theme === "dark" ? "text-cream/50" : "text-darkslate/50"}`}>
                        Pick Start Time
                      </label>
                      <input
                        type="time"
                        value={calendarTime}
                        onChange={(e) => setCalendarTime(e.target.value)}
                        className={`w-full border rounded-lg p-2.5 text-xs focus:outline-none focus:border-amber-500/40 ${theme === "dark" ? "bg-warmblack border-stone-850 text-cream" : "bg-white border-stone-200 text-darkslate"}`}
                      />
                    </div>
                  </div>
 
                  <div className={`border rounded-xl p-3 text-xs space-y-1.5 ${theme === "dark" ? "bg-warmblack/50 border-stone-850 text-cream/80" : "bg-stone-50 border-stone-250 text-darkslate/85"}`}>
                    <p className={`font-semibold ${theme === "dark" ? "text-cream" : "text-darkslate"}`}>Event Outline:</p>
                    <p><strong className={`${theme === "dark" ? "text-gray-500" : "text-gray-400"}`}>Summary:</strong> Clutch Focus: {activeActionItem.task}</p>
                    <p><strong className={`${theme === "dark" ? "text-gray-500" : "text-gray-400"}`}>Duration:</strong> {activeActionItem.real_time_estimate_mins} minutes (Habit adjusted)</p>
                    <p><strong className={`${theme === "dark" ? "text-gray-500" : "text-gray-400"}`}>Description:</strong> Immediate action required: {activeActionItem.next_action}</p>
                  </div>
 
                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadICS(activeActionItem)}
                      className={`flex-1 py-2.5 rounded-xl border font-bold font-mono text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 ${theme === "dark" ? "bg-stone-900 hover:bg-stone-850 border-stone-800 text-cream" : "bg-stone-50 hover:bg-stone-100 border-stone-200 text-darkslate"}`}
                    >
                      <CalendarIcon className="w-4 h-4" />
                      <span>Download .ICS</span>
                    </button>
                    <a
                      href={buildCustomGCalUrl(activeActionItem)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold font-mono text-xs tracking-wider uppercase transition-all shadow-lg shadow-amber-500/10 flex items-center justify-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 fill-current" />
                      <span>Google Calendar</span>
                    </a>
                  </div>
                </div>
              )}
 
            </div>
 
            {/* Footer of Action dialog */}
            <div className={`p-4 border-t flex justify-end gap-2 ${theme === "dark" ? "bg-warmblack border-stone-850" : "bg-stone-50 border-stone-150"}`}>
              <button
                onClick={() => setActiveActionItem(null)}
                className={`px-4 py-2 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-colors ${theme === "dark" ? "text-cream/70 hover:text-cream" : "text-darkslate/70 hover:text-darkslate"}`}
              >
                Close
              </button>
            </div>
 
          </div>
        </div>
      )}
    </div>
  );
}
