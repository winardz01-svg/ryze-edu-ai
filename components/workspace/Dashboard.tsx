"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  Activity,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Heart,
  Network,
  Target,
  TrendingUp,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { AGENTS, type AgentId } from "@/components/agentMeta";
import type { Difficulty, StudyPack } from "@/lib/contracts";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { StudyActivity } from "@/components/workspace/StudyActivity";

export interface DashboardMisconception {
  key: string;
  label: string;
  topic: string;
  count: number;
  resolved: boolean;
  lastSeen: number;
}

export interface DashboardProgress {
  quizAttempts: number;
  quizCorrect: number;
  followUps: number;
  followUpCorrect: number;
  guesses: number;
  rethinks: number;
  rethinksSolved: number;
  level: Difficulty;
  misconceptions: DashboardMisconception[];
}

export interface DashboardSession {
  id: string;
  createdAt: number;
  material: string;
  topic: string;
  pack: StudyPack;
}

const LEVEL_LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

function pct(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}

function greetingForHour(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function StatCard({
  icon: Icon,
  label,
  value,
  number,
  detail,
  index = 0,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  number?: { to: number; suffix?: string };
  detail: string;
  index?: number;
}) {
  return (
    <div className="ws-surface ws-pop p-4 sm:p-5" style={{ "--pop-index": index } as CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <p className="ws-label pt-0.5">{label}</p>
        <Icon className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" aria-hidden />
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[var(--ink)] sm:text-3xl">
        {number ? <AnimatedNumber value={number.to} suffix={number.suffix} /> : value}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{detail}</p>
    </div>
  );
}

function ActionCard({
  icon: Icon,
  title,
  description,
  onClick,
  primary = false,
  index = 0,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: () => void;
  primary?: boolean;
  index?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ "--pop-index": index + 1 } as CSSProperties}
      className={`ws-card-link ws-pop group flex flex-col rounded-xl border p-4 text-left ${
        primary
          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--ivory)] hover:bg-[var(--accent-ink)]"
          : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]"
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <Icon className={`h-5 w-5 ${primary ? "text-[var(--accent-soft)]" : "text-[var(--accent-ink)]"}`} aria-hidden />
        <ArrowRight
          className="h-4 w-4 opacity-60 transition-transform group-hover:translate-x-1"
          aria-hidden
        />
      </span>
      <span className="mt-3 text-sm font-bold leading-tight">{title}</span>
      <span className={`mt-1 text-xs leading-relaxed ${primary ? "text-[var(--ivory)]/75" : "text-[var(--muted)]"}`}>
        {description}
      </span>
    </button>
  );
}

export function Dashboard({
  progress,
  sessions,
  pack,
  topic,
  contextSubject,
  onNavigate,
  onOpenAgent,
  onOpenSession,
}: {
  progress: DashboardProgress;
  sessions: DashboardSession[];
  pack: StudyPack | null;
  topic: string;
  contextSubject?: string;
  onNavigate: (view: "study" | "diagnosis" | "mindmap" | "progress" | "wellbeing") => void;
  onOpenAgent: (agent: AgentId) => void;
  onOpenSession: (session: DashboardSession) => void;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(id);
  }, []);

  const quizAccuracy = pct(progress.quizCorrect, progress.quizAttempts);
  const rethinksSolved = pct(progress.rethinksSolved, progress.rethinks);
  const open = useMemo(
    () =>
      progress.misconceptions
        .filter((m) => !m.resolved)
        .sort((a, b) => b.count - a.count),
    [progress.misconceptions],
  );
  const cleared = progress.misconceptions.filter((m) => m.resolved);
  const mastery = pct(cleared.length, progress.misconceptions.length);
  const summaryReady = pack?.summary.ok ? pack.summary.data : null;

  const greeting = now === null ? "Welcome" : greetingForHour(new Date(now).getHours());
  const dateLabel =
    now === null
      ? ""
      : new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="space-y-7">
      {/* Welcome */}
      <section className="ws-rise flex flex-col gap-6 border-b border-[var(--line)] pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="ws-label">
            {dateLabel ? `${dateLabel} · ` : ""}
            {contextSubject || "IB Diploma Programme"}
          </p>
          <h1
            id="view-dashboard-title"
            tabIndex={-1}
            className="serif mt-3 text-[clamp(2.2rem,5vw,3.5rem)] leading-[1.02] tracking-[-0.02em] outline-none"
          >
            {greeting}
            {sessions.length > 0 ? ", welcome back." : ", ready to study?"}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
            {sessions.length > 0
              ? "Pick up a recent study pack, test your reasoning, or map out a topic you want to understand better."
              : "Bring a topic or your notes. The AI Council turns them into a study pack, then helps you find and fix the gaps in your thinking."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate("study")}
            className="ws-btn ws-btn-primary min-h-11 px-5 py-2.5 text-sm"
          >
            <BookOpen className="h-4 w-4" aria-hidden />
            {sessions.length > 0 ? "Open AI Council" : "Start studying"}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onNavigate("diagnosis")}
            className="ws-btn ws-btn-secondary min-h-11 px-4 py-2.5 text-sm"
          >
            <Activity className="h-4 w-4" aria-hidden />
            Diagnose my reasoning
          </button>
        </div>
      </section>

      {/* Quick actions */}
      <section aria-labelledby="quick-actions-title">
        <h2 id="quick-actions-title" className="sr-only">
          Main study actions
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ActionCard
            primary
            index={0}
            icon={BookOpen}
            title="AI Council"
            description="Build a study pack: summary, tutor, quiz and analogy."
            onClick={() => onNavigate("study")}
          />
          <ActionCard
            index={1}
            icon={Activity}
            title="Reasoning Diagnosis"
            description="Explain your thinking and get a structured diagnosis."
            onClick={() => onNavigate("diagnosis")}
          />
          <ActionCard
            index={2}
            icon={Network}
            title="Mind Maps"
            description="Turn your study pack into a connected concept map."
            onClick={() => onNavigate("mindmap")}
          />
          <ActionCard
            index={3}
            icon={Heart}
            title="Well-being"
            description="Study pacing check-ins, reflections and workload."
            onClick={() => onNavigate("wellbeing")}
          />
        </div>
      </section>

      {/* Real progress stats */}
      <section aria-labelledby="stats-title">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="ws-label">Your numbers</p>
            <h2 id="stats-title" className="serif mt-1 text-2xl leading-tight">
              Learning progress
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("progress")}
            className="ws-btn ws-btn-secondary min-h-9 px-3 py-1.5 text-xs"
          >
            <TrendingUp className="h-3.5 w-3.5" aria-hidden />
            Full progress
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            index={0}
            icon={Target}
            label="Quiz accuracy"
            value={quizAccuracy === null ? "—" : `${quizAccuracy}%`}
            number={quizAccuracy === null ? undefined : { to: quizAccuracy, suffix: "%" }}
            detail={`${progress.quizCorrect} of ${progress.quizAttempts} quiz answers correct`}
          />
          <StatCard
            index={1}
            icon={Activity}
            label="Open gaps"
            value={String(open.length)}
            number={{ to: open.length }}
            detail="Misconceptions still to revisit"
          />
          <StatCard
            index={2}
            icon={BookOpen}
            label="Study packs"
            value={String(sessions.length)}
            number={{ to: sessions.length }}
            detail="Saved in this browser"
          />
          <StatCard
            index={3}
            icon={TrendingUp}
            label="Difficulty level"
            value={LEVEL_LABEL[progress.level]}
            detail={`${cleared.length} misconceptions cleared after follow-up`}
          />
        </div>
      </section>

      {/* Real study activity: weekly summary, chart, calendar and topic progress */}
      <StudyActivity
        now={now}
        sessions={sessions.map((s) => ({ id: s.id, createdAt: s.createdAt, topic: s.topic }))}
        misconceptions={progress.misconceptions}
      />

      {/* Three workspace overviews */}
      <section className="grid gap-5 lg:grid-cols-2" aria-label="Workspace overview">
        {/* AI Council overview */}
        <article className="ws-surface ws-pop flex flex-col p-5 sm:p-6" style={{ "--pop-index": 1 } as CSSProperties}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="ws-label">AI Council</p>
              <h2 className="serif mt-1 text-2xl leading-tight">Four specialists, one pack</h2>
            </div>
            <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">
              {pack ? "Pack loaded" : "No pack yet"}
            </span>
          </div>
          <ul className="mt-4 flex-1 space-y-2">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              const result = pack ? pack[agent.id] : null;
              const status = !pack
                ? { text: "Ready to build", cls: "text-[var(--muted)]", icon: null }
                : !result
                  ? { text: "Not generated", cls: "text-[var(--muted)]", icon: null }
                  : result.ok
                    ? { text: "Ready", cls: "text-[var(--good)]", icon: CheckCircle2 }
                    : { text: "Needs retry", cls: "text-[var(--bad)]", icon: XCircle };
              const StatusIcon = status.icon;
              return (
                <li key={agent.id}>
                  <button
                    type="button"
                    onClick={() => onOpenAgent(agent.id)}
                    className="group flex w-full items-center gap-3 rounded-lg border border-transparent px-2 py-2 text-left transition-colors hover:border-[var(--line)] hover:bg-white"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white ${agent.solid}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-tight">{agent.label}</span>
                      <span className="block truncate text-xs text-[var(--muted)]">{agent.role}</span>
                    </span>
                    <span className={`flex shrink-0 items-center gap-1 text-[11px] font-semibold ${status.cls}`}>
                      {StatusIcon && <StatusIcon className="h-3.5 w-3.5" aria-hidden />}
                      {status.text}
                    </span>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5"
                      aria-hidden
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          {topic ? (
            <p className="mt-3 truncate border-t border-[var(--line)] pt-3 text-xs text-[var(--muted)]">
              Current topic: <span className="font-semibold text-[var(--ink)]">{topic}</span>
            </p>
          ) : null}
        </article>

        {/* Diagnosis + Mind map overview */}
        <div className="grid gap-5">
          <article className="ws-surface ws-pop p-5 sm:p-6" style={{ "--pop-index": 2 } as CSSProperties}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="ws-label">Reasoning Diagnosis</p>
                <h2 className="serif mt-1 text-2xl leading-tight">What to work on next</h2>
              </div>
              <Activity className="h-5 w-5 shrink-0 text-[var(--accent-ink)]" aria-hidden />
            </div>
            {progress.misconceptions.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                No misconceptions tracked yet. Answer a quiz question or explain your thinking in the Socratic
                Tutor and the council will start noting gaps here.
              </p>
            ) : (
              <>
                <p className="mt-3 text-xs text-[var(--muted)]">
                  Mastery after follow-up:{" "}
                  <span className="font-semibold text-[var(--ink)]">
                    {mastery === null ? "—" : `${mastery}%`}
                  </span>
                  {rethinksSolved !== null ? (
                    <>
                      {" · "}Rethinks solved:{" "}
                      <span className="font-semibold text-[var(--ink)]">
                        {progress.rethinksSolved}/{progress.rethinks}
                      </span>
                    </>
                  ) : null}
                </p>
                {open.length > 0 ? (
                  <ul className="mt-3 space-y-1.5">
                    {open.slice(0, 3).map((m) => (
                      <li key={m.key} className="flex items-center gap-2 text-sm">
                        <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--bad)]" />
                        <span className="min-w-0 flex-1 truncate font-medium">{m.label}</span>
                        <span className="shrink-0 rounded-full bg-[var(--ivory)] px-2 py-0.5 text-[10px] text-[var(--muted)]">
                          {m.topic || "General"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-[var(--good)]">All tracked misconceptions are cleared.</p>
                )}
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate("diagnosis")}
                className="ws-btn ws-btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
              >
                Open diagnosis
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </button>
              {pack ? (
                <button
                  type="button"
                  onClick={() => onOpenAgent("tutor")}
                  className="ws-btn ws-btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
                >
                  Practise in Socratic Tutor
                </button>
              ) : null}
            </div>
          </article>

          <article className="ws-surface ws-pop p-5 sm:p-6" style={{ "--pop-index": 3 } as CSSProperties}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="ws-label">Mind Maps</p>
                <h2 className="serif mt-1 text-2xl leading-tight">
                  {summaryReady ? "Your map is ready" : "See how ideas connect"}
                </h2>
              </div>
              <Network className="h-5 w-5 shrink-0 text-[var(--accent-ink)]" aria-hidden />
            </div>
            {summaryReady ? (
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                <span className="font-semibold text-[var(--ink)]">{summaryReady.title}</span> has{" "}
                {summaryReady.bullets.length} key points ready to explore as branches, sub-topics and details.
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
                Generate a study pack to start from its key points, or map any topic directly in the Mind Map
                workspace.
              </p>
            )}
            <button
              type="button"
              onClick={() => onNavigate("mindmap")}
              className="ws-btn ws-btn-secondary mt-4 min-h-9 px-3.5 py-1.5 text-xs"
            >
              Open Mind Maps
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </button>
          </article>
        </div>
      </section>

      {/* Recent sessions */}
      <section className="ws-surface ws-pop p-5 sm:p-6" style={{ "--pop-index": 4 } as CSSProperties} aria-labelledby="recent-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ws-label">Pick up where you left off</p>
            <h2 id="recent-title" className="serif mt-1 text-2xl leading-tight">
              Recent study sessions
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("study")}
            className="ws-btn ws-btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
          >
            New study pack
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>

        {sessions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)]/60 p-6 text-center">
            <BookOpen className="mx-auto h-5 w-5 text-[var(--accent-ink)]" aria-hidden />
            <p className="mt-2 font-semibold">Your study space is ready.</p>
            <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-[var(--muted)]">
              Create your first study pack and it will be saved here for quick access.
            </p>
            <button
              type="button"
              onClick={() => onNavigate("study")}
              className="ws-btn ws-btn-primary mt-4 min-h-10 px-4 py-2 text-sm"
            >
              Create a study pack
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-[var(--line)]">
            {sessions.slice(0, 5).map((session) => {
              const okCount = [
                session.pack.summary,
                session.pack.tutor,
                session.pack.quiz,
                session.pack.analogy,
              ].filter((a) => a.ok).length;
              return (
                <li key={session.id}>
                  <button
                    type="button"
                    onClick={() => onOpenSession(session)}
                    className="group flex w-full items-center justify-between gap-3 py-3.5 text-left transition-colors hover:text-[var(--accent-ink)]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{session.topic}</span>
                      <span className="mt-0.5 flex items-center gap-2 text-xs text-[var(--muted)]">
                        <Clock className="h-3 w-3" aria-hidden />
                        {new Date(session.createdAt).toLocaleDateString()} · {okCount} of 4 agents ready
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-xs font-semibold">
                      Open
                      <ArrowRight
                        className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                        aria-hidden
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
