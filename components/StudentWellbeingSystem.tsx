"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  buildRealisticSchedule,
  CheckInEntry,
  EnergyLevel,
  WorkCategory,
  loadWellbeingSnapshot,
  MoodTag,
  OverwhelmLevel,
  prioritizeSurvivalTasks,
  recommendStudyPlan,
  ReflectionEntry,
  saveWellbeingSnapshot,
  SessionDuration,
  StressLevel,
  StudySessionItem,
  SurvivalTask,
  WellbeingSnapshot,
} from "@/lib/wellbeing/storage";

type SectionTab = "dashboard" | "checkin" | "journal" | "sessions" | "survival";

const WORK_CATEGORIES: WorkCategory[] = [
  "Assignment",
  "Project",
  "Essay",
  "Activity",
  "Test",
  "Exam",
];

function tomorrowISODate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

const TAB_ITEMS: Array<[SectionTab, string]> = [
  ["dashboard", "Dashboard"],
  ["checkin", "Check-in"],
  ["journal", "Reflection Journal"],
  ["sessions", "Study Sessions"],
  ["survival", "Survival Mode"],
];

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function MagneticButton({
  children,
  className = "",
  type = "button",
  onClick,
  disabled = false,
}: {
  children: React.ReactNode;
  className?: string;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function handleMouseMove(e: React.MouseEvent<HTMLButtonElement>) {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.14;
    setOffset({
      x: Math.max(-6, Math.min(6, dx)),
      y: Math.max(-4, Math.min(4, dy)),
    });
  }

  function handleMouseLeave() {
    setOffset({ x: 0, y: 0 });
  }

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={`transition-transform duration-150 ease-out active:scale-95 disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

function HoldToConfirmButton({
  label,
  holdingLabel = "Keep holding...",
  onConfirm,
  className = "",
}: {
  label: string;
  holdingLabel?: string;
  onConfirm: () => void;
  className?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const frameRef = useRef<number | null>(null);
  const startRef = useRef<number | null>(null);
  const firedRef = useRef(false);
  const durationMs = 750;

  function stopHold() {
    setHolding(false);
    setProgress(0);
    startRef.current = null;
    if (frameRef.current !== null) {
      window.cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }

  function step(now: number) {
    if (startRef.current === null) startRef.current = now;
    const elapsed = now - startRef.current;
    const nextPct = Math.min(100, Math.round((elapsed / durationMs) * 100));
    setProgress(nextPct);
    if (nextPct >= 100 && !firedRef.current) {
      firedRef.current = true;
      stopHold();
      onConfirm();
      return;
    }
    frameRef.current = window.requestAnimationFrame(step);
  }

  function startHold() {
    firedRef.current = false;
    setHolding(true);
    frameRef.current = window.requestAnimationFrame(step);
  }

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      onMouseDown={startHold}
      onMouseUp={stopHold}
      onMouseLeave={stopHold}
      onTouchStart={startHold}
      onTouchEnd={stopHold}
      className={`relative overflow-hidden rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 select-none ${className}`}
    >
      <span
        aria-hidden="true"
        style={{ width: `${progress}%` }}
        className="pointer-events-none absolute inset-y-0 left-0 bg-rose-100 transition-[width] duration-75"
      />
      <span className="relative z-10">{holding ? `${holdingLabel} (${progress}%)` : label}</span>
    </button>
  );
}

function VelocityTiltCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!ref.current) return;
    const prev = lastPos.current;
    lastPos.current = { x: e.clientX, y: e.clientY };
    const vx = prev ? e.clientX - prev.x : 0;
    const vy = prev ? e.clientY - prev.y : 0;
    setTilt({
      rx: Math.max(-3.5, Math.min(3.5, -vy * 0.14)),
      ry: Math.max(-3.5, Math.min(3.5, vx * 0.14)),
    });
  }

  function handleLeave() {
    lastPos.current = null;
    setTilt({ rx: 0, ry: 0 });
  }

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        transform: `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
      className={`transition-transform duration-150 ease-out ${className}`}
    >
      {children}
    </div>
  );
}

function LiquidHeartBadge({ pulse }: { pulse: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-500 ring-1 ring-rose-200 transition-transform duration-300 ${
        pulse ? "scale-110" : "scale-100"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4 fill-current"
        style={{
          animation: pulse ? "liquid-heart-morph 1.1s ease-in-out" : undefined,
        }}
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    </span>
  );
}

function SkeletonHandoffBlock() {
  return (
    <div aria-busy="true" className="mt-5 grid gap-4 md:grid-cols-3">
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="animate-pulse space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <div className="h-4 w-2/5 rounded bg-slate-200" />
          <div className="h-3 w-4/5 rounded bg-slate-200" />
          <div className="h-3 w-3/5 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

export default function StudentWellbeingSystem() {
  const [mounted, setMounted] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);
    const [activeTab, setActiveTab] = useState<SectionTab>("dashboard");
  const [squashedTab, setSquashedTab] = useState<SectionTab | null>(null);
  const [heartPulse, setHeartPulse] = useState(false);
  const [state, setState] = useState<WellbeingSnapshot>({
    checkIns: [],
    reflections: [],
    sessions: [],
    tasks: [],
  });

  const [searchOpen, setSearchOpen] = useState(false);
  const [filterQuery, setFilterQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [energy, setEnergy] = useState<EnergyLevel>("steady");
  const [stress, setStress] = useState<StressLevel>("moderate");
  const [overwhelm, setOverwhelm] = useState<OverwhelmLevel>("manageable");
  const [mood, setMood] = useState<MoodTag>("focused");
  const [availableMinutes, setAvailableMinutes] = useState<number>(45);

  const [reflectionSubject, setReflectionSubject] = useState<string>("");
  const [understood, setUnderstood] = useState<string>("");
  const [struggledWith, setStruggledWith] = useState<string>("");
  const [nextGoal, setNextGoal] = useState<string>("");

  const [sessionTitle, setSessionTitle] = useState<string>("");
  const [sessionSubject, setSessionSubject] = useState<string>("");
  const [sessionCategory, setSessionCategory] = useState<WorkCategory>("Assignment");
  const [durationMinutes, setDurationMinutes] = useState<SessionDuration>(25);
  const [breakMinutes, setBreakMinutes] = useState<number>(5);
  const [rescheduleDate, setRescheduleDate] = useState<string>("");
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const [taskTitle, setTaskTitle] = useState<string>("");
  const [taskSubject, setTaskSubject] = useState<string>("");
  const [taskCategory, setTaskCategory] = useState<WorkCategory>("Assignment");
  const [taskDueDate, setTaskDueDate] = useState<string>("");
  const [taskMinutes, setTaskMinutes] = useState<number>(60);
  const [taskStepsRaw, setTaskStepsRaw] = useState<string>("");
  const [scheduleBudget, setScheduleBudget] = useState<number>(90);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setState(loadWellbeingSnapshot());
      setNowMs(Date.now());
      setMounted(true);
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    saveWellbeingSnapshot(state);
  }, [mounted, state]);

  useEffect(() => {
    if (!isRunning || !activeSessionId) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setState((curr) => ({
            ...curr,
            sessions: curr.sessions.map((s) =>
              s.id === activeSessionId
                ? { ...s, status: "completed", completedAt: new Date().toISOString() }
                : s
            ),
          }));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, activeSessionId]);

  function triggerHeartPulse() {
    setHeartPulse(true);
    window.setTimeout(() => setHeartPulse(false), 650);
  }

  function handleSelectTab(tabKey: SectionTab) {
    setSquashedTab(tabKey);
    window.setTimeout(() => setSquashedTab(null), 160);
    setActiveTab(tabKey);
    setOpenMenuId(null);
    if (tabKey === "checkin" || tabKey === "dashboard") {
      triggerHeartPulse();
    }
  }

  const liveSuggestion = useMemo(
    () => recommendStudyPlan({ energy, stress, overwhelm, availableMinutes }),
    [energy, stress, overwhelm, availableMinutes]
  );

  const orderedTasks = useMemo(() => {
    const ranked = prioritizeSurvivalTasks(state.tasks, nowMs);
    const q = filterQuery.trim().toLowerCase();
    return ranked.filter((t) => {
      const matchesCat = filterCategory === "ALL" || t.category === filterCategory;
      const matchesText =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.steps.some((st) => st.toLowerCase().includes(q));
      return matchesCat && matchesText;
    });
  }, [state.tasks, filterCategory, filterQuery, nowMs]);

  const filteredReflections = useMemo(() => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return state.reflections;
    return state.reflections.filter(
      (r) =>
        r.subject.toLowerCase().includes(q) ||
        r.understood.toLowerCase().includes(q) ||
        r.struggledWith.toLowerCase().includes(q) ||
        r.nextGoal.toLowerCase().includes(q)
    );
  }, [state.reflections, filterQuery]);

  const schedulePreview = useMemo(
    () => buildRealisticSchedule(state.tasks, scheduleBudget),
    [state.tasks, scheduleBudget]
  );

  function handleSaveCheckIn(e: React.FormEvent) {
    e.preventDefault();
    const rec = recommendStudyPlan({ energy, stress, overwhelm, availableMinutes });
    const entry: CheckInEntry = {
      id: makeId("chk"),
      createdAt: new Date().toISOString(),
      energy,
      stress,
      overwhelm,
      mood,
      availableMinutes: Math.max(5, availableMinutes),
      recommendedMinutes: rec.minutes,
      suggestionNote: rec.note,
    };
    setDurationMinutes(rec.minutes);
    setBreakMinutes(rec.breakMinutes);
    setState((curr) => ({ ...curr, checkIns: [entry, ...curr.checkIns] }));
    triggerHeartPulse();
  }

  function handleSaveReflection(e: React.FormEvent) {
    e.preventDefault();
    if (!understood.trim() && !struggledWith.trim() && !nextGoal.trim()) return;
    const entry: ReflectionEntry = {
      id: makeId("ref"),
      createdAt: new Date().toISOString(),
      subject: reflectionSubject.trim() || "General",
      understood: understood.trim(),
      struggledWith: struggledWith.trim(),
      nextGoal: nextGoal.trim(),
    };
    setState((curr) => ({ ...curr, reflections: [entry, ...curr.reflections] }));
    setUnderstood("");
    setStruggledWith("");
    setNextGoal("");
  }

  function handleCreateAndStartSession(e: React.FormEvent) {
    e.preventDefault();
    const newSession: StudySessionItem = {
      id: makeId("ses"),
      title: sessionTitle.trim() || `${sessionCategory} Study Block`,
      subject: sessionSubject.trim() || "General",
      category: sessionCategory,
      durationMinutes,
      breakMinutes: Math.max(0, breakMinutes),
      status: "in_progress",
      scheduledFor: rescheduleDate || undefined,
    };
    setState((curr) => ({ ...curr, sessions: [newSession, ...curr.sessions] }));
    setActiveSessionId(newSession.id);
    setSecondsLeft(durationMinutes * 60);
    setIsRunning(true);
    setSessionTitle("");
  }

  function handlePauseSession() {
    setIsRunning(false);
    if (!activeSessionId) return;
    setState((curr) => ({
      ...curr,
      sessions: curr.sessions.map((s) => (s.id === activeSessionId ? { ...s, status: "paused" } : s)),
    }));
  }

  function handleResumeSession() {
    if (!activeSessionId || secondsLeft <= 0) return;
    setIsRunning(true);
    setState((curr) => ({
      ...curr,
      sessions: curr.sessions.map((s) =>
        s.id === activeSessionId ? { ...s, status: "in_progress" } : s
      ),
    }));
  }

  function handleStopSession() {
    setIsRunning(false);
    if (!activeSessionId) return;
    setState((curr) => ({
      ...curr,
      sessions: curr.sessions.map((s) =>
        s.id === activeSessionId && s.status !== "completed" ? { ...s, status: "scheduled" } : s
      ),
    }));
    setActiveSessionId(null);
  }

  function handleRescheduleSession(sessionId: string, customDate?: string) {
    const targetDate = customDate || rescheduleDate || tomorrowISODate();
    if (activeSessionId === sessionId) {
      setIsRunning(false);
      setActiveSessionId(null);
    }
    setOpenMenuId(null);
    setState((curr) => ({
      ...curr,
      sessions: curr.sessions.map((s) =>
        s.id === sessionId ? { ...s, status: "rescheduled", scheduledFor: targetDate } : s
      ),
    }));
  }

  function handleDeleteSession(sessionId: string) {
    if (activeSessionId === sessionId) {
      setIsRunning(false);
      setActiveSessionId(null);
    }
    setOpenMenuId(null);
    setState((curr) => ({
      ...curr,
      sessions: curr.sessions.filter((s) => s.id !== sessionId),
    }));
  }

  function handleAddSurvivalTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const steps = taskStepsRaw
      .split(/\r?\n|;/)
      .map((s) => s.trim())
      .filter(Boolean);

    const task: SurvivalTask = {
      id: makeId("tsk"),
      title: taskTitle.trim(),
      subject: taskSubject.trim() || "General",
      category: taskCategory,
      dueDate: taskDueDate,
      estimatedMinutes: Math.max(15, taskMinutes),
      steps:
        steps.length > 0
          ? steps
          : ["Outline key requirements", "Draft first section", "Review and refine"],
      completed: false,
    };
    setState((curr) => ({ ...curr, tasks: [task, ...curr.tasks] }));
    setTaskTitle("");
    setTaskStepsRaw("");
  }

  function toggleTaskComplete(id: string) {
    setState((curr) => ({
      ...curr,
      tasks: curr.tasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)),
    }));
  }

  function nudgeTaskEffort(id: string, deltaMinutes: number) {
    setOpenMenuId(null);
    setState((curr) => ({
      ...curr,
      tasks: curr.tasks.map((t) =>
        t.id === id ? { ...t, estimatedMinutes: Math.max(15, t.estimatedMinutes + deltaMinutes) } : t
      ),
    }));
  }

  function removeTask(id: string) {
    setOpenMenuId(null);
    setState((curr) => ({
      ...curr,
      tasks: curr.tasks.filter((t) => t.id !== id),
    }));
  }

  const latestCheckIn = state.checkIns[0];
  const completedTasksCount = state.tasks.filter((t) => t.completed).length;
  const totalSeconds = durationMinutes * 60;
  const sessionProgressPct =
    activeSessionId && totalSeconds > 0
      ? Math.max(0, Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100)))
      : 0;
  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60
  ).padStart(2, "0")}`;

  return (
    <section className="rounded-3xl border border-slate-200/70 bg-white/85 p-5 shadow-xl shadow-slate-900/[0.04] backdrop-blur-xl sm:p-6">
      <style>{`
        @keyframes liquid-heart-morph {
          0% { transform: scale(1) rotate(0deg); border-radius: 9999px; }
          35% { transform: scale(1.22) rotate(-6deg); }
          70% { transform: scale(0.94) rotate(5deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
      `}</style>

      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <LiquidHeartBadge pulse={heartPulse} />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              TraceLearn Well-being &amp; Study Pacing
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-slate-900">
              Student Well-being &amp; Emotional Intelligence System
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Private to your browser storage now, structured for future Supabase persistence.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 transition-all duration-200">
            <button
              type="button"
              aria-expanded={searchOpen}
              onClick={() => {
                setSearchOpen((prev) => {
                  if (prev) setFilterQuery("");
                  return !prev;
                });
              }}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white active:scale-95"
            >
              {searchOpen ? "Close Filter" : "Filter"}
            </button>
            {searchOpen && (
              <input
                type="search"
                aria-label="Filter journal entries and study tasks"
                placeholder="Subject, task, or note..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="ml-1 w-40 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 outline-none focus:w-52 focus:border-indigo-500 transition-all duration-200"
              />
            )}
          </div>

          <nav aria-label="Well-being sections" className="flex flex-wrap gap-1.5">
            {TAB_ITEMS.map(([tabKey, label]) => {
              const isSelected = activeTab === tabKey;
              const isSquashed = squashedTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => handleSelectTab(tabKey)}
                  style={{
                    transform: isSquashed ? "scaleX(0.94) scaleY(0.88)" : undefined,
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 ${
                    isSelected
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {!mounted ? (
        <SkeletonHandoffBlock />
      ) : (
        <>
          {activeTab === "dashboard" && (
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              <VelocityTiltCard className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Current Check-in &amp; Pacing
                </h3>
                {latestCheckIn ? (
                  <div className="mt-2 space-y-1.5 text-xs text-slate-700">
                    <p>
                      Energy: <strong>{latestCheckIn.energy}</strong> · Stress:{" "}
                      <strong>{latestCheckIn.stress}</strong> · Overwhelm:{" "}
                      <strong>{latestCheckIn.overwhelm}</strong>
                    </p>
                    <p>
                      Mood: <strong>{latestCheckIn.mood}</strong> · Suggested block:{" "}
                      <strong>{latestCheckIn.recommendedMinutes} min</strong>
                    </p>
                    <p className="pt-1 text-slate-600">{latestCheckIn.suggestionNote}</p>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">
                    No check-ins recorded yet. Use the Check-in tab anytime to tailor session length
                    to how your day feels.
                  </p>
                )}
              </VelocityTiltCard>

              <VelocityTiltCard className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold text-slate-900">Workload &amp; Milestones</h3>
                {state.tasks.length > 0 ? (
                  <div className="mt-2 space-y-2 text-xs text-slate-700">
                    <p>
                      Tasks completed: <strong>{completedTasksCount}</strong> of{" "}
                      <strong>{state.tasks.length}</strong>
                    </p>
                    <ul className="space-y-1">
                      {orderedTasks.slice(0, 3).map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            [{t.category}] {t.title}
                          </span>
                          <span className="shrink-0 text-slate-500">{t.dueDate || "No date"}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">
                    No tasks added yet. Add projects, essays, assignments, tests, or exams in Survival
                    Mode.
                  </p>
                )}
              </VelocityTiltCard>

              <VelocityTiltCard className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-semibold text-slate-900">Recent Private Reflections</h3>
                {state.reflections.length > 0 ? (
                  <div className="mt-2 space-y-2 text-xs text-slate-700">
                    {state.reflections.slice(0, 2).map((r) => (
                      <div key={r.id} className="rounded-lg bg-white p-2.5">
                        <p className="font-semibold text-slate-900">{r.subject}</p>
                        {r.nextGoal && (
                          <p className="mt-0.5 text-slate-600">Next goal: {r.nextGoal}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-slate-600">
                    No reflections written yet. Jot down what clicked, what felt tricky, and your next
                    step in Reflection Journal.
                  </p>
                )}
              </VelocityTiltCard>
            </div>
          )}

          {activeTab === "checkin" && (
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleSaveCheckIn} className="space-y-4">
                <p className="text-xs text-slate-600">
                  Optional check-in to adapt study block length. This is a study pacing tool, not a
                  mental-health assessment.
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-slate-700">
                    Energy
                    <select
                      value={energy}
                      onChange={(e) => setEnergy(e.target.value as EnergyLevel)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="low">Low</option>
                      <option value="steady">Steady</option>
                      <option value="high">High</option>
                    </select>
                  </label>

                  <label className="text-xs font-medium text-slate-700">
                    Stress
                    <select
                      value={stress}
                      onChange={(e) => setStress(e.target.value as StressLevel)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="calm">Calm</option>
                      <option value="moderate">Moderate</option>
                      <option value="stretched">Stretched</option>
                    </select>
                  </label>

                  <label className="text-xs font-medium text-slate-700">
                    Overwhelm
                    <select
                      value={overwhelm}
                      onChange={(e) => setOverwhelm(e.target.value as OverwhelmLevel)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="manageable">Manageable</option>
                      <option value="heavy">Heavy</option>
                      <option value="loaded">Loaded</option>
                    </select>
                  </label>

                  <label className="text-xs font-medium text-slate-700">
                    Mood
                    <select
                      value={mood}
                      onChange={(e) => setMood(e.target.value as MoodTag)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="focused">Focused</option>
                      <option value="curious">Curious</option>
                      <option value="neutral">Neutral</option>
                      <option value="tired">Tired</option>
                      <option value="anxious">Anxious</option>
                    </select>
                  </label>
                </div>

                <label className="block text-xs font-medium text-slate-700">
                  Available study time (minutes)
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={availableMinutes}
                    onChange={(e) => setAvailableMinutes(Number(e.target.value) || 15)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <div className="rounded-xl bg-indigo-50 p-3.5 text-xs text-indigo-950">
                  <p className="font-semibold">
                    Suggested Session: {liveSuggestion.minutes} min + {liveSuggestion.breakMinutes}{" "}
                    min break
                  </p>
                  <p className="mt-1">{liveSuggestion.note}</p>
                </div>

                <MagneticButton
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Save Check-in
                </MagneticButton>
              </form>

              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-900">Check-in History</h3>
                {state.checkIns.length > 0 ? (
                  state.checkIns.slice(0, 6).map((item) => (
                    <div key={item.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                      <div className="flex items-center justify-between text-slate-500">
                        <span>{new Date(item.createdAt).toLocaleString()}</span>
                        <span>{item.recommendedMinutes}m suggested</span>
                      </div>
                      <p className="mt-1 text-slate-800">
                        Energy: <strong>{item.energy}</strong> · Stress:{" "}
                        <strong>{item.stress}</strong> · Overwhelm:{" "}
                        <strong>{item.overwhelm}</strong> · Mood: <strong>{item.mood}</strong>
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">No check-ins logged yet.</p>
                )}
              </div>
            </div>
          )}

          {activeTab === "journal" && (
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleSaveReflection} className="space-y-3">
                <label className="block text-xs font-medium text-slate-700">
                  Subject / Module
                  <input
                    type="text"
                    placeholder="e.g., Chemistry test, class project, essay draft"
                    value={reflectionSubject}
                    onChange={(e) => setReflectionSubject(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  What I understood
                  <textarea
                    rows={2}
                    value={understood}
                    onChange={(e) => setUnderstood(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  What I struggled with
                  <textarea
                    rows={2}
                    value={struggledWith}
                    onChange={(e) => setStruggledWith(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  Next learning goal
                  <textarea
                    rows={2}
                    value={nextGoal}
                    onChange={(e) => setNextGoal(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <MagneticButton
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Save Private Reflection
                </MagneticButton>
              </form>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Previous Reflections</h3>
                {filteredReflections.length > 0 ? (
                  filteredReflections.map((ref) => (
                    <article key={ref.id} className="rounded-xl border border-slate-200 p-3.5 text-xs">
                      <div className="flex items-center justify-between text-slate-500">
                        <strong className="text-slate-900">{ref.subject}</strong>
                        <span>{new Date(ref.createdAt).toLocaleDateString()}</span>
                      </div>
                      {ref.understood && (
                        <p className="mt-1.5 text-slate-700">
                          <strong>Understood:</strong> {ref.understood}
                        </p>
                      )}
                      {ref.struggledWith && (
                        <p className="mt-1 text-slate-700">
                          <strong>Struggled with:</strong> {ref.struggledWith}
                        </p>
                      )}
                      {ref.nextGoal && (
                        <p className="mt-1 text-slate-700">
                          <strong>Next goal:</strong> {ref.nextGoal}
                        </p>
                      )}
                    </article>
                  ))
                ) : (
                  <p className="text-xs text-slate-500">
                    {filterQuery
                      ? "No reflections match your current filter."
                      : "Your reflections will appear here."}
                  </p>
                )}
              </div>
            </div>
          )}

          {activeTab === "sessions" && (
            <div className="mt-5 space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Sustainable Session Timer</p>
                    <p className="text-2xl font-bold tabular-nums text-slate-900">{formattedTimer}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!isRunning && activeSessionId && (
                      <button
                        type="button"
                        onClick={handleResumeSession}
                        className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white active:scale-95"
                      >
                        Resume
                      </button>
                    )}
                    {isRunning && (
                      <button
                        type="button"
                        onClick={handlePauseSession}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white active:scale-95"
                      >
                        Pause
                      </button>
                    )}
                    {activeSessionId && (
                      <HoldToConfirmButton
                        label="Hold to Stop"
                        onConfirm={handleStopSession}
                      />
                    )}
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleCreateAndStartSession}
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
              >
                <input
                  type="text"
                  placeholder="Session topic"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Subject"
                  value={sessionSubject}
                  onChange={(e) => setSessionSubject(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={sessionCategory}
                  onChange={(e) => setSessionCategory(e.target.value as WorkCategory)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {WORK_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  value={durationMinutes}
                  onChange={(e) => {
                    const mins = Number(e.target.value) as SessionDuration;
                    setDurationMinutes(mins);
                    setSecondsLeft(mins * 60);
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value={15}>15 minutes</option>
                  <option value={25}>25 minutes</option>
                  <option value={40}>40 minutes</option>
                </select>

                <button
                  type="submit"
                  className="relative overflow-hidden rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 active:scale-95"
                >
                  {activeSessionId && (
                    <span
                      aria-hidden="true"
                      style={{ width: `${sessionProgressPct}%` }}
                      className="pointer-events-none absolute inset-y-0 left-0 bg-indigo-950/35 transition-[width] duration-300"
                    />
                  )}
                  <span className="relative z-10">
                    {activeSessionId ? `In Progress · ${sessionProgressPct}%` : "Start Session"}
                  </span>
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="flex items-center gap-1.5 text-slate-700">
                  Optional break (min):
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(Number(e.target.value) || 0)}
                    className="w-20 rounded border border-slate-300 px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-1.5 text-slate-700">
                  Reschedule date:
                  <input
                    type="date"
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="rounded border border-slate-300 px-2 py-1"
                  />
                </label>
              </div>

              <div className="space-y-2">
                {state.sessions.map((s) => {
                  const menuOpen = openMenuId === `ses_${s.id}`;
                  return (
                    <VelocityTiltCard
                      key={s.id}
                      className="relative flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {s.title}{" "}
                          <span className="font-normal text-slate-500">({s.category})</span>
                        </p>
                        <p className="text-slate-600">
                          {s.durationMinutes}m · {s.breakMinutes}m optional break · Status:{" "}
                          <strong>{s.status}</strong>
                          {s.scheduledFor ? ` · Date: ${s.scheduledFor}` : ""}
                        </p>
                      </div>

                      <div className="relative flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRescheduleSession(s.id)}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-slate-700 hover:bg-slate-100 active:scale-95"
                        >
                          Reschedule
                        </button>
                        <button
                          type="button"
                          aria-expanded={menuOpen}
                          onClick={() => setOpenMenuId(menuOpen ? null : `ses_${s.id}`)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-slate-600 hover:bg-slate-100 active:scale-95"
                        >
                          More
                        </button>

                        {menuOpen && (
                          <div
                            style={{ transformOrigin: "top right" }}
                            className="absolute right-0 top-9 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                          >
                            <button
                              type="button"
                              onClick={() => handleRescheduleSession(s.id)}
                              className="block w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100"
                            >
                              Move to chosen date
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSession(s.id)}
                              className="block w-full rounded-lg px-2.5 py-1.5 text-left text-rose-700 hover:bg-rose-50"
                            >
                              Remove session
                            </button>
                          </div>
                        )}
                      </div>
                    </VelocityTiltCard>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "survival" && (
            <div className="mt-5 grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleAddSurvivalTask} className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">Add Workload Item</h3>
                  <select
                    aria-label="Filter task category"
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                  >
                    <option value="ALL">All categories</option>
                    {WORK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Task or milestone title"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <select
                    value={taskCategory}
                    onChange={(e) => setTaskCategory(e.target.value as WorkCategory)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {WORK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Subject (e.g., Physics, History)"
                    value={taskSubject}
                    onChange={(e) => setTaskSubject(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <label className="block text-xs font-medium text-slate-700">
                  Estimated effort (minutes)
                  <input
                    type="number"
                    min={15}
                    max={1200}
                    value={taskMinutes}
                    onChange={(e) => setTaskMinutes(Number(e.target.value) || 30)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  Break into smaller steps (one per line)
                  <textarea
                    rows={3}
                    placeholder={"Gather sources\nOutline argument\nDraft section 1"}
                    value={taskStepsRaw}
                    onChange={(e) => setTaskStepsRaw(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>

                <MagneticButton
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Add to Survival Plan
                </MagneticButton>
              </form>

              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Prioritized Workload</h3>
                  <div className="mt-2 space-y-2">
                    {orderedTasks.length > 0 ? (
                      orderedTasks.map((task) => {
                        const menuOpen = openMenuId === `tsk_${task.id}`;
                        return (
                          <VelocityTiltCard
                            key={task.id}
                            className="relative rounded-xl border border-slate-200 p-3 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <label className="flex items-start gap-2 font-semibold text-slate-900">
                                <input
                                  type="checkbox"
                                  checked={task.completed}
                                  onChange={() => toggleTaskComplete(task.id)}
                                  className="mt-0.5 active:scale-90 transition-transform"
                                />
                                <span
                                  className={task.completed ? "line-through text-slate-400" : ""}
                                >
                                  [{task.category}] {task.title}
                                </span>
                              </label>
                              <div className="relative flex shrink-0 items-center gap-2 text-slate-500">
                                <span>
                                  {task.dueDate || "Flexible"} · {task.estimatedMinutes}m
                                </span>
                                <button
                                  type="button"
                                  aria-expanded={menuOpen}
                                  onClick={() => setOpenMenuId(menuOpen ? null : `tsk_${task.id}`)}
                                  className="rounded border border-slate-200 px-1.5 py-0.5 text-slate-600 hover:bg-slate-100"
                                >
                                  Adjust
                                </button>

                                {menuOpen && (
                                  <div
                                    style={{ transformOrigin: "top right" }}
                                    className="absolute right-0 top-7 z-20 w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => nudgeTaskEffort(task.id, -15)}
                                      className="block w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100"
                                    >
                                      Trim effort (-15m)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => nudgeTaskEffort(task.id, 15)}
                                      className="block w-full rounded-lg px-2.5 py-1.5 text-left text-slate-700 hover:bg-slate-100"
                                    >
                                      Add buffer (+15m)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeTask(task.id)}
                                      className="block w-full rounded-lg px-2.5 py-1.5 text-left text-rose-700 hover:bg-rose-50"
                                    >
                                      Delete item
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                            <ul className="mt-2 list-disc pl-6 text-slate-600">
                              {task.steps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ul>
                          </VelocityTiltCard>
                        );
                      })
                    ) : (
                      <p className="text-xs text-slate-500">
                        {filterQuery || filterCategory !== "ALL"
                          ? "No items match your current filter."
                          : "No workload items added yet."}
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-900">
                      Realistic Schedule with Rest
                    </h4>
                    <label className="flex items-center gap-1.5 text-xs text-slate-600">
                      Window (min):
                      <input
                        type="number"
                        min={15}
                        max={300}
                        value={scheduleBudget}
                        onChange={(e) => setScheduleBudget(Number(e.target.value) || 60)}
                        className="w-16 rounded border border-slate-300 bg-white px-1.5 py-0.5"
                      />
                    </label>
                  </div>
                  <div className="mt-2 space-y-1.5 text-xs">
                    {schedulePreview.length > 0 ? (
                      schedulePreview.map((blk, i) => (
                        <div key={i} className="rounded-lg bg-white p-2.5">
                          <p className="font-medium text-slate-900">
                            {blk.minutes}m · {blk.title}
                          </p>
                          <p className="text-slate-500">{blk.note}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-500">Add open tasks to generate a paced schedule.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
