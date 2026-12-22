"use client";

import { CouncilStatus, startCouncil, type CouncilState } from "@/components/CouncilStatus";
import BlurText from "@/components/BlurText";
import CountUp from "@/components/CountUp";
import GradientText from "@/components/GradientText";
import { AGENTS, getAgent, type AgentId } from "@/components/agentMeta";
import { packToMarkdown } from "@/lib/exportMarkdown";
import { requestStudyPack } from "@/lib/client/studyRequests";

import StudentWellbeingSystem from "@/components/StudentWellbeingSystem";

import { MisconceptionReport, type DiagnosisBreakdown } from "@/components/MisconceptionReport";
import { MindMap } from "@/components/MindMap";
import { FormEvent, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Confidence } from "@/lib/contracts";
import { Space_Grotesk } from "next/font/google";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  History,
  Heart,
  Home as HomeIcon,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageCircleQuestion,
  RotateCcw,
  Sparkles,
  Target,
  Terminal,
  Trash2,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  AnswerSource,
  Diagnosis,
  DiagnoseResponse,
  Difficulty,
  LearningContext,
  NextDifficulty,
  QuizQuestion,
  StudyPack,
  Summary,
  TutorQuestion,
} from "@/app/api/study/route";
import { ContextPicker, toRequestContext, useStoredContext } from "@/components/ContextPicker";

const font = Space_Grotesk({ subsets: ["latin"], display: "swap" });

const MAX_INPUT_CHARS = 12_000;

const RAINBOW =
  "linear-gradient(90deg,#ff2d75,#ff9d00,#ffe600,#2bff88,#00e5ff,#7c3aed,#ff2d75)";
const DOT_GRID = {
  backgroundImage: "radial-gradient(rgba(76,29,149,0.16) 1px, transparent 1px)",
  backgroundSize: "22px 22px",
};

const GLASS = "border border-slate-200/70 bg-white/75 backdrop-blur-xl ring-1 ring-white/70";
const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";

const PRESETS = [
  { label: "Newton's laws of motion", text: "Newton's laws of motion — inertia, F = ma, and action–reaction pairs" },
  { label: "Photosynthesis", text: "Photosynthesis — light reactions, the Calvin cycle, and where a plant's mass comes from" },
  { label: "Why we have seasons", text: "The seasons — Earth's axial tilt, angle of sunlight, and day length" },
];

function SummaryView({ summary }: { summary: Summary }) {
  const [view, setView] = useState<"list" | "map">("list");

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold tracking-tight">{summary.title}</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView("list")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              view === "list"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Key Points
          </button>
          <button
            type="button"
            onClick={() => setView("map")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              view === "map"
                ? "bg-violet-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Mind Map
          </button>
        </div>
      </div>

      {view === "map" ? (
        <MindMap
          topic={summary.title}
          bullets={summary.bullets}
        />
      ) : (
        <ol className="space-y-3">
          {summary.bullets.map((bullet, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-700 to-fuchsia-500 text-xs font-bold text-white shadow-lg">
                {i + 1}
              </span>
              <p className="leading-relaxed text-slate-800">{bullet}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Adaptive loop: types, storage and helpers                           */
/* ------------------------------------------------------------------ */

const PROGRESS_KEY = "study-council:progress:v1";
const SESSIONS_KEY = "study-council:sessions:v1";
const MAX_SESSIONS = 50;
const MAX_MISCONCEPTIONS = 30;

const LEVELS: Difficulty[] = ["easy", "medium", "hard"];
const LEVEL_LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const NEXT_LABEL: Record<NextDifficulty, string> = {
  easier: "Follow-up difficulty: easier ↓",
  same: "Follow-up difficulty: same →",
  harder: "Follow-up difficulty: harder ↑",
};

const CONFIDENCE_LABEL: Record<Confidence, string> = {
  unsure: "Unsure",
  fairly: "Fairly sure",
  sure: "Sure",
};

interface Misconception {
  key: string;
  label: string;
  topic: string;
  count: number;
  resolved: boolean;
  lastSeen: number;
}

interface Progress {
  quizAttempts: number;
  quizCorrect: number;
  followUps: number;
  followUpCorrect: number;
  /** Quiz answers the student flagged as guesses. Reported separately so they do not look like mastery. */
  guesses: number;
  /** Socratic rethinks: tries after a guiding question, and how many ended in a correct explanation. */
  rethinks: number;
  rethinksSolved: number;
  /** Misses in a row. Sent to the server so repeated mistakes lower the difficulty. */
  streakMisses: number;
  level: Difficulty;
  misconceptions: Misconception[];
}

interface Session {
  id: string;
  createdAt: number;
  material: string;
  topic: string;
  pack: StudyPack;
}

const EMPTY_PROGRESS: Progress = {
  quizAttempts: 0,
  quizCorrect: 0,
  followUps: 0,
  followUpCorrect: 0,
  guesses: 0,
  rethinks: 0,
  rethinksSolved: 0,
  streakMisses: 0,
  level: "medium",
  misconceptions: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function pct(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}

function shiftLevel(level: Difficulty, direction: NextDifficulty): Difficulty {
  const shift = direction === "harder" ? 1 : direction === "easier" ? -1 : 0;
  return LEVELS[Math.min(LEVELS.length - 1, Math.max(0, LEVELS.indexOf(level) + shift))];
}

function makeKey(topic: string, label: string): string {
  return `${topic.trim().toLowerCase()}::${label.trim().toLowerCase()}`;
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Kept outside the component so React's purity lint accepts the call in event handlers.
function nowMs(): number {
  return Date.now();
}

function readStorage(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked (private windows). The app still works; progress just won't persist.
  }
}

function loadProgress(): Progress {
  const raw = readStorage(PROGRESS_KEY);
  if (!isRecord(raw)) return EMPTY_PROGRESS;

  const list = Array.isArray(raw.misconceptions) ? raw.misconceptions : [];
  const misconceptions: Misconception[] = list
    .filter(isRecord)
    .map((m) => ({
      key: String(m.key ?? ""),
      label: String(m.label ?? ""),
      topic: String(m.topic ?? ""),
      count: Math.max(1, num(m.count)),
      resolved: m.resolved === true,
      lastSeen: num(m.lastSeen),
    }))
    .filter((m) => m.key && m.label);

  return {
    quizAttempts: num(raw.quizAttempts),
    quizCorrect: num(raw.quizCorrect),
    followUps: num(raw.followUps),
    followUpCorrect: num(raw.followUpCorrect),
    guesses: num(raw.guesses),
    rethinks: num(raw.rethinks),
    rethinksSolved: num(raw.rethinksSolved),
    streakMisses: num(raw.streakMisses),
    level: LEVELS.includes(raw.level as Difficulty) ? (raw.level as Difficulty) : "medium",
    misconceptions,
  };
}

function isAgentResult(value: unknown): boolean {
  if (!isRecord(value) || typeof value.ok !== "boolean") return false;
  return value.ok ? "data" in value : typeof value.error === "string";
}

function isStudyPack(value: unknown): value is StudyPack {
  return (
    isRecord(value) &&
    isAgentResult(value.summary) &&
    isAgentResult(value.tutor) &&
    isAgentResult(value.quiz) &&
    isAgentResult(value.analogy)
  );
}

function isDiagnoseResponse(value: unknown): value is DiagnoseResponse {
  return (
    isRecord(value) &&
    typeof value.model === "string" &&
    isRecord(value.diagnosis) &&
    typeof value.diagnosis.diagnosisStatus === "string" &&
    typeof value.diagnosis.reasoningExplanation === "string"
  );
}

function loadSessions(): Session[] {
  const raw = readStorage(SESSIONS_KEY);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .filter(
      (s) =>
        typeof s.id === "string" &&
        typeof s.material === "string" &&
        typeof s.topic === "string" &&
        isStudyPack(s.pack),
    )
    .map((s) => ({
      id: s.id as string,
      createdAt: num(s.createdAt),
      material: s.material as string,
      topic: s.topic as string,
      pack: s.pack as StudyPack,
    }))
    .slice(0, MAX_SESSIONS);
}

interface DiagnoseInput {
  question: string;
  studentAnswer: string;
  correctAnswer: string;
  source: AnswerSource;
  /** True when this diagnosis is the first sign of a miss (so it should extend the miss streak). */
  countMiss: boolean;
  /** How sure the student said they were. Optional. */
  confidence?: Confidence;
  /** Set on a Socratic retry: the misconception label the student is trying to get past. */
  rethinkOf?: string | null;
}

/** Everything the quiz and tutor views need from the page, passed down as one object. */
interface Adaptive {
  topic: string;
  diagnose: (input: DiagnoseInput) => Promise<DiagnoseResponse>;
  recordQuiz: (correct: boolean) => void;
  recordFollowUp: (label: string | null, correct: boolean) => void;
  recordGuess: () => void;
}

type DiagState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; result: DiagnoseResponse };

function useDiagnosis(adaptive: Adaptive) {
  const [state, setState] = useState<DiagState>({ status: "idle" });

  async function run(input: DiagnoseInput) {
    setState({ status: "loading" });
    try {
      setState({ status: "done", result: await adaptive.diagnose(input) });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof Error ? err.message : "Diagnosis failed. Try again.",
      });
    }
  }

  return [state, run] as const;
}

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

function OptionButton({
  text,
  state,
  disabled,
  onClick,
}: {
  text: string;
  state: "idle" | "correct" | "wrong" | "dim";
  disabled: boolean;
  onClick: () => void;
}) {
  const look = {
    correct: "border-emerald-500 bg-emerald-50",
    wrong: "border-rose-500 bg-rose-50",
    dim: "border-slate-200/80 opacity-60",
    idle: "border-slate-200/80 hover:-translate-y-0.5 hover:border-violet-600 hover:bg-violet-50 hover:shadow-lg",
  }[state];

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition duration-200 ${FOCUS} ${look}`}
    >
      <span>{text}</span>
      {state === "correct" && <CheckCircle2 aria-label="Correct" className="h-5 w-5 shrink-0 text-emerald-600" />}
      {state === "wrong" && <XCircle aria-label="Incorrect" className="h-5 w-5 shrink-0 text-rose-600" />}
    </button>
  );
}

function ConfidencePicker({
  value,
  onChange,
  disabled,
}: {
  value: Confidence | undefined;
  onChange: (value: Confidence | undefined) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label="How sure are you? (optional)" className="mb-3 flex flex-wrap items-center gap-2">
      <span className="text-xs font-bold uppercase tracking-wide text-slate-600">How sure are you?</span>
      {(Object.keys(CONFIDENCE_LABEL) as Confidence[]).map((key) => (
        <button
          key={key}
          type="button"
          disabled={disabled}
          aria-pressed={value === key}
          onClick={() => onChange(value === key ? undefined : key)}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS} ${
            value === key ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-800 hover:bg-slate-200"
          }`}
        >
          {CONFIDENCE_LABEL[key]}
        </button>
      ))}
    </div>
  );
}

/** "Answer + reasoning": a free-text box that asks WHY, plus an honest way to say "I guessed". */
function ReasonBox({
  onSubmit,
  onGuess,
  busy,
  label,
  placeholder,
  submitLabel,
}: {
  onSubmit: (text: string) => void;
  onGuess?: () => void;
  busy: boolean;
  label: string;
  placeholder: string;
  submitLabel: string;
}) {
  const [text, setText] = useState("");
  const id = useId();
  return (
    <div className="mt-3">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        value={text}
        onChange={(e: { target: { value: string } }) => setText(e.target.value)}
        rows={2}
        placeholder={placeholder}
        className={`w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed outline-none transition hover:border-violet-300 focus:border-violet-600 focus:ring-4 focus:ring-violet-100 ${FOCUS}`}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => {
            onSubmit(text.trim());
            setText("");
          }}
          className={`group flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-violet-900 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
          {submitLabel}
        </button>
        {onGuess && (
          <button
            type="button"
            disabled={busy}
            onClick={onGuess}
            className={`rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 ${FOCUS}`}
          >
            I just guessed
          </button>
        )}
      </div>
    </div>
  );
}

function FollowUp({
  question,
  label,
  adaptive,
}: {
  question: QuizQuestion;
  label: string | null;
  adaptive: Adaptive;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const locked = chosen !== null;

  function pick(index: number) {
    if (locked) return;
    setChosen(index);
    adaptive.recordFollowUp(label, index === question.correctIndex);
  }

  return (
    <div className="mt-4 rounded-2xl border border-l-4 border-slate-200/80 border-l-violet-600 bg-white p-4 shadow-sm sm:p-5">
      <p className="inline-block rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-violet-800">
        🎯 Targeted follow-up
      </p>
      <p className="mt-2 font-semibold leading-relaxed">{question.question}</p>
      <div className="mt-3 space-y-2">
        {question.options.map((option, i) => (
          <OptionButton
            key={i}
            text={option}
            disabled={locked}
            onClick={() => pick(i)}
            state={
              locked && i === question.correctIndex
                ? "correct"
                : locked && i === chosen
                  ? "wrong"
                  : locked
                    ? "dim"
                    : "idle"
            }
          />
        ))}
      </div>
      {locked && (
        <p role="status" className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-800">
          <strong>
            {chosen === question.correctIndex ? "Nailed it 🎉 — misconception cleared. " : "Not yet — "}
          </strong>
          {question.explanation}
        </p>
      )}
    </div>
  );
}

/** Adapts the one-shot diagnosis to the 4-part report component. */
function toBreakdown(d: Diagnosis): DiagnosisBreakdown {
  return {
    understands: d.understood ?? [],
    misunderstands: d.misunderstood ?? [],
    evidence: d.evidence ? [`“${d.evidence}”`] : [],
    underlyingMisconception: d.misconceptionLabel ?? "Unnamed misconception",
  };
}

function DiagnosisCard({
  state,
  adaptive,
  onRethink,
}: {
  state: DiagState;
  adaptive: Adaptive;
  /** Socratic intervention: the student revises their thinking and the council checks it again. */
  onRethink?: (text: string, label: string | null) => void;
}) {
  if (state.status === "idle") return null;

  if (state.status === "loading") {
    return (
      <p role="status" className="mt-3 flex items-center gap-2 text-sm font-medium text-slate-700">
        <Loader2 className="h-4 w-4 animate-spin text-violet-700" />
        Diagnosing your reasoning — checking the thinking, not just the answer…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <p role="alert" className="mt-3 flex gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
        <AlertCircle className="h-4 w-4 shrink-0" />
        {state.message}
      </p>
    );
  }

  const { diagnosis: d, model } = state.result;
  const badge =
    d.diagnosisStatus === "correct"
      ? { cls: "bg-emerald-100 text-emerald-900", text: "✅ Correct reasoning" }
      : d.diagnosisStatus === "misconception_detected"
        ? { cls: "bg-rose-100 text-rose-900", text: `🎯 Misconception: ${d.misconceptionLabel ?? "unnamed"}` }
        : { cls: "bg-amber-100 text-amber-900", text: "🤔 Insufficient evidence — explain your step" };

  return (
    <div className="mt-4 rounded-2xl border border-l-4 border-slate-200/80 border-l-fuchsia-500 bg-white/85 p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.cls}`}>{badge.text}</span>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {NEXT_LABEL[d.nextDifficulty]}
        </span>
      </div>
      <p className="mt-3 leading-relaxed text-slate-800">{d.reasoningExplanation}</p>

      {d.diagnosisStatus === "insufficient_evidence" && (
        <p className="mt-3 text-sm font-medium text-amber-900">
          Add more detail in the reasoning box — say what you think happens and why — then check again.
        </p>
      )}

      {d.diagnosisStatus === "misconception_detected" &&
        ((d.understood?.length ?? 0) > 0 || (d.misunderstood?.length ?? 0) > 0) && (
          <div className="mt-4">
            <MisconceptionReport diagnosis={toBreakdown(d)} />
          </div>
        )}

      {d.diagnosisStatus === "misconception_detected" && d.socraticPrompt && onRethink && (
        <div className="mt-4 rounded-2xl border border-l-4 border-slate-200/80 border-l-amber-400 bg-amber-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-900">🧭 Think about this first</p>
          <p className="mt-1 font-semibold leading-relaxed text-amber-950">{d.socraticPrompt}</p>
          <ReasonBox
            key={d.socraticPrompt}
            busy={false}
            label="Revise your answer with that in mind"
            placeholder="Now I think … because …"
            submitLabel="Try again"
            onSubmit={(text) => onRethink(text, d.misconceptionLabel)}
          />
        </div>
      )}

      {d.followUpQuestion && (
        <FollowUp
          key={d.followUpQuestion.question}
          question={d.followUpQuestion}
          label={d.misconceptionLabel}
          adaptive={adaptive}
        />
      )}

      <p className="mt-3 text-xs text-slate-600">
        {model === "rules"
          ? "Checked by a built-in safeguard — no AI guess involved."
          : `Diagnosed by ${model} — AI can be wrong, so use your own judgment.`}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tutor and quiz views                                                */
/* ------------------------------------------------------------------ */

function TutorItem({
  item,
  index,
  adaptive,
}: {
  item: TutorQuestion;
  index: number;
  adaptive: Adaptive;
}) {
  const [text, setText] = useState("");
  const [diag, run] = useDiagnosis(adaptive);
  const busy = diag.status === "loading";

  const [confidence, setConfidence] = useState<Confidence | undefined>(undefined);

  function check(answer: string, rethinkOf: string | null = null) {
    void run({
      question: item.question,
      studentAnswer: answer,
      correctAnswer: "",
      source: "tutor",
      countMiss: !rethinkOf,
      confidence,
      rethinkOf: rethinkOf ?? undefined,
    });
  }

  return (
    <li className="rounded-2xl border border-l-4 border-slate-200/80 border-l-fuchsia-500 bg-white p-4 shadow-sm sm:p-5">
      <p className="mb-1 inline-block rounded-full bg-fuchsia-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-fuchsia-800">
        Step {index + 1}
      </p>
      <p className="mt-1 font-semibold leading-relaxed">{item.question}</p>
      <textarea
        aria-label={`Your answer to step ${index + 1}`}
        value={text}
        onChange={(e: { target: { value: string } }) => setText(e.target.value)}
        placeholder="Try it yourself first — explain your thinking, then check it 👀"
        rows={3}
        className={`mt-3 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed outline-none transition hover:border-violet-300 focus:border-violet-600 focus:ring-4 focus:ring-violet-100 ${FOCUS}`}
      />
      <div className="mt-3">
        <ConfidencePicker value={confidence} onChange={setConfidence} disabled={busy} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => check(text.trim())}
          className={`group flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-violet-900 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
          {busy ? "Checking…" : "Check my reasoning"}
          {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
        </button>
        <details className="text-sm">
          <summary className={`cursor-pointer font-semibold text-violet-700 ${FOCUS}`}>💡 Show hint</summary>
          <p className="mt-2 rounded-xl bg-amber-100 p-3 text-amber-950">{item.hint}</p>
        </details>
      </div>

      <DiagnosisCard state={diag} adaptive={adaptive} onRethink={(answer, label) => check(answer, label)} />
    </li>
  );
}

function TutorView({ questions, adaptive }: { questions: TutorQuestion[]; adaptive: Adaptive }) {
  return (
    <ol className="space-y-5">
      {questions.map((item, i) => (
        <TutorItem key={i} item={item} index={i} adaptive={adaptive} />
      ))}
    </ol>
  );
}

function QuizItem({
  q,
  index,
  chosen,
  onPick,
  adaptive,
}: {
  q: QuizQuestion;
  index: number;
  chosen: number | undefined;
  onPick: (option: number) => void;
  adaptive: Adaptive;
}) {
  const [diag, run] = useDiagnosis(adaptive);
  const [confidence, setConfidence] = useState<Confidence | undefined>(undefined);
  const [guessed, setGuessed] = useState(false);
  const locked = chosen !== undefined;
  const wrong = locked && chosen !== q.correctIndex;
  const busy = diag.status === "loading";

  function pick(option: number) {
    if (locked) return;
    onPick(option);
    const correct = option === q.correctIndex;
    adaptive.recordQuiz(correct);
    if (!correct) {
      void run({
        question: q.question,
        studentAnswer: q.options[option],
        correctAnswer: q.options[q.correctIndex],
        source: "quiz",
        countMiss: false,
        confidence,
      });
    }
  }

  /** The student explains WHY (or revises after a Socratic question). Right answers get checked too. */
  function explain(text: string, rethinkOf: string | null = null) {
    if (chosen === undefined) return;
    void run({
      question: `${q.question}\nThe student picked: ${q.options[chosen]}`,
      studentAnswer: text,
      correctAnswer: q.options[q.correctIndex],
      source: "tutor",
      countMiss: false,
      confidence,
      rethinkOf: rethinkOf ?? undefined,
    });
  }

  return (
    <fieldset className="rounded-2xl border border-l-4 border-slate-200/80 border-l-cyan-500 bg-white p-4 shadow-sm sm:p-5">
      <legend className="px-1 font-semibold">
        {index + 1}. {q.question}
      </legend>
      {!locked && <ConfidencePicker value={confidence} onChange={setConfidence} />}
      <div className="mt-2 space-y-2">
        {q.options.map((option, oi) => (
          <OptionButton
            key={oi}
            text={option}
            disabled={locked}
            onClick={() => pick(oi)}
            state={
              locked && oi === q.correctIndex
                ? "correct"
                : locked && oi === chosen
                  ? "wrong"
                  : locked
                    ? "dim"
                    : "idle"
            }
          />
        ))}
      </div>
      {locked && (
        <p role="status" className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-800">
          <strong>{wrong ? "Not quite — " : "Correct 🎉 "}</strong>
          {q.explanation}
        </p>
      )}
      {locked && !guessed && (diag.status !== "done" || diag.result.diagnosis.diagnosisStatus === "insufficient_evidence") && (
        <ReasonBox
          busy={busy}
          label={wrong ? "Why did you pick that?" : "Nice — what was your reasoning?"}
          placeholder="I thought … because …"
          submitLabel={busy ? "Checking…" : "Check my reasoning"}
          onSubmit={(text) => explain(text)}
          onGuess={() => {
            setGuessed(true);
            adaptive.recordGuess();
          }}
        />
      )}
      {guessed && <p className="mt-3 text-sm text-slate-700">Marked as a guess — it won&apos;t count toward mastery.</p>}
      <DiagnosisCard state={diag} adaptive={adaptive} onRethink={(text, label) => explain(text, label)} />
    </fieldset>
  );
}

function QuizView({ questions, adaptive }: { questions: QuizQuestion[]; adaptive: Adaptive }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [round, setRound] = useState(0);
  const answered = Object.keys(answers).length;
  const score = questions.filter((q, i) => answers[i] === q.correctIndex).length;

  return (
    <div className="space-y-6">
      {questions.map((q, qi) => (
        <QuizItem
          key={`${round}-${qi}`}
          q={q}
          index={qi}
          chosen={answers[qi]}
          onPick={(option) => setAnswers((prev) => ({ ...prev, [qi]: option }))}
          adaptive={adaptive}
        />
      ))}

      {answered === questions.length && (
        <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-violet-800 via-fuchsia-600 to-pink-500 p-4 text-white shadow-xl">
          <p className="font-bold">
            You scored {score} / {questions.length} {score === questions.length ? "🏆" : "💪"}
          </p>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setRound((n) => n + 1);
            }}
            className={`flex items-center gap-2 rounded-xl bg-white/20 px-3 py-2 text-sm font-semibold transition hover:-translate-y-0.5 hover:bg-white/30 ${FOCUS}`}
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </div>
      )}
    </div>
  );
}

function downloadPackMarkdown(currentPack: StudyPack, titleText: string) {
  const md = packToMarkdown(currentPack, titleText);
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(titleText || "study-pack").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "study-pack"}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

function AgentPanel({ id, pack, adaptive }: { id: AgentId; pack: StudyPack; adaptive: Adaptive }) {
  const result = pack[id];

  if (!result.ok) {
    return (
      <div role="alert" className="flex gap-3 rounded-2xl border border-rose-200/80 bg-rose-50/80 p-4 text-rose-900 sm:p-5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-semibold">This agent could not finish.</p>
          <p className="mt-1 text-sm leading-relaxed">{result.error}</p>
          <p className="mt-1.5 text-xs opacity-80">Generate again to retry this agent.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {id === "summary" && pack.summary.ok && <SummaryView summary={pack.summary.data} />}
      {id === "tutor" && pack.tutor.ok && <TutorView questions={pack.tutor.data} adaptive={adaptive} />}
      {id === "quiz" && pack.quiz.ok && <QuizView questions={pack.quiz.data} adaptive={adaptive} />}
      {id === "analogy" && pack.analogy.ok && (
        <p className="whitespace-pre-wrap leading-relaxed text-slate-800">{pack.analogy.data}</p>
      )}
      <p className="mt-6 flex items-start gap-2 border-t border-slate-200/70 pt-4 text-xs leading-relaxed text-slate-500">
        <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
        <span>
          Answered by <span className="font-semibold text-slate-700">{result.model}</span> — AI can be wrong, so check important facts against your notes.
        </span>
      </p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Progress tracker and past sessions                                  */
/* ------------------------------------------------------------------ */

function Bar({ label, value, detail }: { label: string; value: number | null; detail: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-slate-800">
          {value === null ? "—" : `${value}%`} <span className="text-xs text-slate-600">{detail}</span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? 0}
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${value ?? 0}%`, backgroundImage: RAINBOW }}
        />
      </div>
    </div>
  );
}

function ProgressPanel({ progress, onReset }: { progress: Progress; onReset: () => void }) {
  const open = progress.misconceptions
    .filter((m) => !m.resolved)
    .sort((a, b) => b.count - a.count);
  const improved = progress.misconceptions.filter((m) => m.resolved);
  const total = progress.misconceptions.length;
  const empty = progress.quizAttempts === 0 && total === 0;
  const byTopic = new Map<string, { topic: string; total: number; cleared: number }>();
  for (const m of progress.misconceptions) {
    const row = byTopic.get(m.topic) ?? { topic: m.topic, total: 0, cleared: 0 };
    row.total += 1;
    if (m.resolved) row.cleared += 1;
    byTopic.set(m.topic, row);
  }
  const topics = [...byTopic.values()].sort((a, b) => b.total - a.total);

  return (
    <section aria-labelledby="progress-title" className={`${GLASS} overflow-hidden rounded-3xl shadow-xl shadow-slate-900/[0.05]`}>
      <div aria-hidden className="h-1.5" style={{ backgroundImage: RAINBOW }} />
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="progress-title" className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <TrendingUp className="h-5 w-5 text-violet-700" /> Your progress
          </h2>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-900">
              Difficulty: {LEVEL_LABEL[progress.level]}
            </span>
            <button
              type="button"
              onClick={onReset}
              disabled={empty && progress.level === "medium"}
              className={`flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold shadow transition hover:-translate-y-0.5 hover:shadow-lg disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
            >
              <Trash2 className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Bar
            label="Quiz accuracy"
            value={pct(progress.quizCorrect, progress.quizAttempts)}
            detail={`${progress.quizCorrect}/${progress.quizAttempts} correct`}
          />
          <Bar
            label="Rethinks solved (Socratic)"
            value={pct(progress.rethinksSolved, progress.rethinks)}
            detail={`${progress.rethinksSolved}/${progress.rethinks} tries`}
          />
          <Bar
            label="Mastery after follow-up"
            value={pct(improved.length, total)}
            detail={`${improved.length}/${total} misconceptions cleared`}
          />
        </div>

        {progress.guesses > 0 && (
          <p className="mt-3 text-xs text-slate-700">
            {progress.guesses} quiz answer{progress.guesses === 1 ? "" : "s"} flagged as guesses — worth revisiting.
          </p>
        )}

        {topics.length > 0 && (
          <div className="mt-6 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-lg">
            <h3 className="text-sm font-bold">By topic</h3>
            <ul className="mt-3 space-y-3">
              {topics.map((t) => (
                <li key={t.topic}>
                  <Bar
                    label={t.topic || "General"}
                    value={pct(t.cleared, t.total)}
                    detail={`${t.cleared}/${t.total} cleared`}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}

        {empty ? (
          <p className="mt-6 rounded-2xl bg-violet-50 p-4 text-sm text-violet-950">
            Nothing tracked yet — get a quiz question wrong (or explain your reasoning in the Socratic
            Tutor) and the council will start mapping what to work on. Saved in this browser only.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 border-l-4 border-l-rose-500 bg-white p-4 shadow-sm sm:p-5">
              <h3 className="text-sm font-bold">Still struggling with</h3>
              {open.length === 0 ? (
                <p className="mt-2 text-sm text-slate-700">Nothing open — nice 🎉</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {open.map((m) => (
                    <li key={m.key} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{m.label}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{m.topic}</span>
                      {m.count >= 2 && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900">
                          🔁 recurring ×{m.count}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-2xl border border-slate-200/80 border-l-4 border-l-emerald-500 bg-white p-4 shadow-sm sm:p-5">
              <h3 className="text-sm font-bold">Improved after follow-up</h3>
              {improved.length === 0 ? (
                <p className="mt-2 text-sm text-slate-700">Answer a targeted follow-up correctly to clear one.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {improved.map((m) => (
                    <li key={m.key} className="flex flex-wrap items-center gap-2 text-sm">
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span className="font-medium">{m.label}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">{m.topic}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function HistoryDrawer({
  sessions,
  onOpen,
  onClear,
}: {
  sessions: Session[];
  onOpen: (session: Session) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`${GLASS} mt-4 rounded-2xl shadow-lg`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="past-sessions"
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left font-semibold transition hover:bg-violet-50/60 ${FOCUS}`}
      >
        <span className="flex items-center gap-2">
          <History className="h-4 w-4 text-violet-700" /> Past sessions
          <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-900">{sessions.length}</span>
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div id="past-sessions" className="border-t border-slate-200/80 p-4">
          {sessions.length === 0 ? (
            <p className="text-sm text-slate-700">
              No sessions yet — generate a study pack and it will be saved here, in this browser only.
            </p>
          ) : (
            <>
              <ul className="space-y-2">
                {sessions.map((s) => {
                  const okCount = [s.pack.summary, s.pack.tutor, s.pack.quiz, s.pack.analogy].filter((a) => a.ok).length;
                  return (
                    <li
                      key={s.id}
                      className="group flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow transition hover:-translate-y-0.5 hover:shadow-lg"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{s.topic}</p>
                        <p className="text-xs text-slate-600">
                          {new Date(s.createdAt).toLocaleString()} · {okCount}/4 agents
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpen(s)}
                        className={`flex items-center gap-1.5 rounded-lg bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-900 ${FOCUS}`}
                      >
                        Open <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={onClear}
                className={`mt-3 flex items-center gap-1.5 text-xs font-semibold text-rose-700 hover:underline ${FOCUS}`}
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear all sessions
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SectionLabel({ id }: { id: AgentId }) {
  const agent = getAgent(id);
  const Icon = agent.icon;
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm ${agent.gradient}`}>
        <Icon className="h-5 w-5" />
      </span>
      <span>
        <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">AI Council</span>
        <h3 className="text-base font-bold tracking-tight text-slate-950">{agent.label}</h3>
      </span>
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-4 space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-2 text-sm text-slate-800">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          {item}
        </li>
      ))}
    </ul>
  );
}

function SectionTitle({ badge, title, sub }: { badge: string; title: string; sub: string }) {
  return (
    <div className="mb-10 text-center">
      <span className="inline-block rounded-full bg-violet-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-violet-800">
        {badge}
      </span>
      <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-xl text-slate-700">{sub}</p>
    </div>
  );
}

const FEATURES = [
  {
    emoji: "🧠",
    title: "Understand, don't memorize",
    stripe: "border-l-violet-600",
    items: ["Key ideas boiled down to 5 bullets", "Works on a topic name or pages of notes", "Plain language, no jargon walls"],
  },
  {
    emoji: "🎯",
    title: "Practice that pushes back",
    stripe: "border-l-fuchsia-500",
    items: ["Socratic questions with hidden hints", "Instant-feedback multiple-choice quiz", "Retry until it sticks"],
  },
  {
    emoji: "💡",
    title: "Ideas that stick",
    stripe: "border-l-cyan-400",
    items: ["One memorable analogy for the hardest concept", "Shows where the analogy breaks down", "Four agents working in parallel"],
  },
];

const BENTO_AGENTS = [
  { icon: BookOpen, name: "Summarizer", model: "gemma-4-31b-it:free", text: "Extracts the key concepts into a 5-bullet study summary.", color: "border-l-violet-600" },
  { icon: MessageCircleQuestion, name: "Socratic Tutor", model: "nemotron-3.5-lightning:free", text: "Three step-by-step questions — hints stay hidden until you ask.", color: "border-l-fuchsia-500" },
  { icon: ListChecks, name: "Quiz Master", model: "gemma-4-31b-it:free", text: "Three multiple-choice questions with explanations.", color: "border-l-cyan-400" },
  { icon: Lightbulb, name: "Analogy", model: "openrouter/free", text: "The hardest concept, explained with a pop-culture analogy.", color: "border-l-amber-400" },
];

const TERMINAL_LINES = [
  { c: "text-slate-400", t: "$ TraceLearn --topic \"Bernoulli's principle\"" },
  { c: "text-cyan-300", t: "[council] dispatching 4 agents in parallel…" },
  { c: "text-violet-300", t: "[summarizer] ✓ 5 key concepts extracted" },
  { c: "text-fuchsia-300", t: "[tutor]      ✓ 3 Socratic questions ready" },
  { c: "text-amber-300", t: "[quiz]       ✓ 3 questions validated" },
  { c: "text-emerald-300", t: "[analogy]    ✓ analogy drafted" },
  { c: "text-white", t: "[council] study pack ready ✨" },
];


type ViewId = "home" | "study" | "quiz" | "tutor" | "wellbeing" | "progress" | "how";

const VIEWS: { id: ViewId; label: string; icon: typeof BookOpen }[] = [
  { id: "home", label: "Home", icon: HomeIcon },
  { id: "study", label: "Study", icon: BookOpen },
  { id: "quiz", label: "Quizzes", icon: ListChecks },
  { id: "tutor", label: "Tutor", icon: MessageCircleQuestion },
  { id: "wellbeing", label: "Well-being", icon: Heart },
  { id: "progress", label: "Progress", icon: TrendingUp },
  { id: "how", label: "How it works", icon: Lightbulb },
];
const VIEW_IDS = VIEWS.map((v) => v.id);

function viewFromHash(hash: string): ViewId | null {
  const id = hash.replace(/^#/, "");
  return VIEW_IDS.find((v) => v === id) ?? null;
}

function ViewHeading({ id, title, sub }: { id: ViewId; title: string; sub: string }) {
  return (
    <div className="mb-5">
      <h2 id={`view-${id}-title`} tabIndex={-1} className="text-2xl font-bold tracking-tight text-slate-950 outline-none sm:text-3xl">
        {title}
      </h2>
      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">{sub}</p>
    </div>
  );
}

function NeedPack({ what, onGo }: { what: string; onGo: () => void }) {
  return (
    <div className={`${GLASS} rounded-3xl p-8 text-center shadow-xl shadow-slate-900/[0.04]`}>
      <p className="text-lg font-bold text-slate-950">No study pack yet</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
        Generate a study pack from your notes first — then {what} will appear here.
      </p>
      <button
        type="button"
        onClick={onGo}
        className={`group mx-auto mt-5 flex items-center gap-2 rounded-2xl bg-slate-950 px-5 py-3 font-semibold text-white shadow-xl transition hover:-translate-y-0.5 hover:bg-violet-900 ${FOCUS}`}
      >
        Go to Study <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
      </button>
    </div>
  );
}

export default function Home() {
  const [material, setMaterial] = useState("");
  // The notes the current pack was built from. Diagnoses use these, even if the textarea is edited.
  const [packMaterial, setPackMaterial] = useState("");
  const [topic, setTopic] = useState("");
  const [pack, setPack] = useState<StudyPack | null>(null);
  const [packId, setPackId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [council, setCouncil] = useState<CouncilState>(startCouncil);
  const [error, setError] = useState("");
  const [view, setView] = useState<ViewId>("home");
  // 1 = the new view sits to the right of the old one, -1 = left. Drives the slide direction.
  const [dir, setDir] = useState<1 | -1>(1);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [hydrated, setHydrated] = useState(false);
  // What the student is studying (subject, level, topic). Sent with every request so the council can tailor itself.
  const [context, setContext] = useStoredContext();
  // The context the CURRENT pack was made with, so follow-up diagnoses use the same one.
  const [packContext, setPackContext] = useState<LearningContext | undefined>(undefined);
  const seen = useRef(new Set<string>());

  // localStorage only exists in the browser, so load it after the first render.
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 360);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setProgress(loadProgress());
      setSessions(loadSessions());
      const fromHash = viewFromHash(window.location.hash);
      if (fromHash) setView(fromHash);
      setHydrated(true);
    }, 0);
    // Browser Back/Forward move between views, because every view change adds a history entry.
    const onPop = () => {
      const next = viewFromHash(window.location.hash) ?? "home";
      setView((prev) => {
        setDir(VIEW_IDS.indexOf(next) >= VIEW_IDS.indexOf(prev) ? 1 : -1);
        return next;
      });
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  useEffect(() => {
    document.title = `${VIEWS.find((v) => v.id === view)?.label ?? "Study"} · TraceLearn`;
  }, [view]);

  useEffect(() => {
    if (!confirmClearAll) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirmClearAll(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmClearAll]);

  function goTo(next: ViewId) {
    if (next === view) return;
    setDir(VIEW_IDS.indexOf(next) > VIEW_IDS.indexOf(view) ? 1 : -1);
    setView(next);
    window.history.pushState(null, "", `#${next}`);
    window.scrollTo({ top: 0 });
    // Move keyboard and screen-reader focus to the new view's heading.
    window.requestAnimationFrame(() => document.getElementById(`view-${next}-title`)?.focus());
  }

  useEffect(() => {
    if (hydrated) writeStorage(PROGRESS_KEY, progress);
  }, [hydrated, progress]);

  useEffect(() => {
    if (hydrated) writeStorage(SESSIONS_KEY, sessions);
  }, [hydrated, sessions]);

  async function runStudy(text: string) {
    const trimmed = text.trim();
    if (loading || trimmed.length < 3) return;

    const requestContext = toRequestContext(context);
    const startedAt = nowMs();
    setCouncil(startCouncil());
    setMaterial(text);
    setLoading(true);
    setError("");
    setPack(null);

    try {
      // Four separate requests: each agent reports as it finishes and a slow one cannot block the rest.
      const data = await requestStudyPack(text, requestContext, (agent, outcome) => {
        setCouncil((prev) => ({ ...prev, [agent]: { state: outcome.state, ms: outcome.ms } }));
      });
      if (!isStudyPack(data)) throw new Error("The server sent an unexpected response. Try again.");

      // The student's own topic text stays the same between runs, so progress is not split by the AI's changing title.
      const title = data.topicLabel ?? (data.summary.ok ? data.summary.data.title : trimmed.slice(0, 60));
      seen.current.clear();
      setPack(data);
      setPackMaterial(text);
      setPackContext(requestContext);
      setTopic(title);
      setPackId((n) => n + 1);
      setSessions((prev) =>
        [{ id: makeId(), createdAt: Date.now(), material: text, topic: title, pack: data }, ...prev].slice(
          0,
          MAX_SESSIONS,
        ),
      );
    } catch (err) {
      const elapsed = Math.max(1, nowMs() - startedAt);
      setCouncil({
        summary: { state: "failed", ms: elapsed },
        tutor: { state: "failed", ms: elapsed },
        quiz: { state: "failed", ms: elapsed },
        analogy: { state: "failed", ms: elapsed },
      });
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void runStudy(material);
  }

  function openSession(session: Session) {
    seen.current.clear();
    setError("");
    setMaterial(session.material);
    setPackMaterial(session.material);
    setPackContext(undefined);
    setTopic(session.topic);
    setPack(session.pack);
    setPackId((n) => n + 1);
  }

  /* ---- adaptive loop ---- */

  function recordQuiz(correct: boolean) {
    setProgress((p) => ({
      ...p,
      quizAttempts: p.quizAttempts + 1,
      quizCorrect: p.quizCorrect + (correct ? 1 : 0),
      streakMisses: correct ? 0 : p.streakMisses + 1,
    }));
  }

  function recordFollowUp(label: string | null, correct: boolean) {
    const id = label ? makeKey(topic, label) : null;
    const now = Date.now();
    setProgress((p) => ({
      ...p,
      followUps: p.followUps + 1,
      followUpCorrect: p.followUpCorrect + (correct ? 1 : 0),
      streakMisses: correct ? 0 : p.streakMisses + 1,
      // Getting the follow-up right is what "mastery" means here, so it also nudges difficulty up.
      level: correct ? shiftLevel(p.level, "harder") : p.level,
      misconceptions:
        correct && id
          ? p.misconceptions.map((m) => (m.key === id ? { ...m, resolved: true, lastSeen: now } : m))
          : p.misconceptions,
    }));
  }

  function recordGuess() {
    setProgress((p) => ({ ...p, guesses: p.guesses + 1 }));
  }

  function applyDiagnosis(d: Diagnosis, input: DiagnoseInput) {
    // Resubmitting the exact same answer must not count twice.
    const dedupe = `${input.question}||${input.studentAnswer}`;
    if (seen.current.has(dedupe)) return;
    seen.current.add(dedupe);

    const label = d.misconceptionLabel;
    const now = Date.now();
    const isRethink = input.rethinkOf !== undefined;

    setProgress((p) => {
      const level = shiftLevel(p.level, d.nextDifficulty);
      const rethinks = isRethink ? p.rethinks + 1 : p.rethinks;

      // A Socratic retry that now reads as correct is a second, independent sign the student got past it.
      if (isRethink && d.diagnosisStatus === "correct") {
        const id = input.rethinkOf ? makeKey(topic, input.rethinkOf) : null;
        return {
          ...p,
          level,
          rethinks,
          rethinksSolved: p.rethinksSolved + 1,
          streakMisses: 0,
          misconceptions: id
            ? p.misconceptions.map((m) => (m.key === id ? { ...m, resolved: true, lastSeen: now } : m))
            : p.misconceptions,
        };
      }

      if (d.diagnosisStatus === "misconception_detected" && label) {
        const id = makeKey(topic, label);
        const exists = p.misconceptions.some((m) => m.key === id);
        const misconceptions = exists
          ? p.misconceptions.map((m) =>
              m.key === id ? { ...m, count: m.count + 1, resolved: false, lastSeen: now } : m,
            )
          : [...p.misconceptions, { key: id, label, topic, count: 1, resolved: false, lastSeen: now }].slice(
              -MAX_MISCONCEPTIONS,
            );
        return { ...p, level, rethinks, misconceptions, streakMisses: input.countMiss ? p.streakMisses + 1 : p.streakMisses };
      }
      if (d.diagnosisStatus === "correct") return { ...p, level, rethinks, streakMisses: 0 };
      return { ...p, level, rethinks };
    });
  }

  async function diagnose(input: DiagnoseInput): Promise<DiagnoseResponse> {
    const response = await fetch("/api/study", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "diagnose",
        material: packMaterial,
        question: input.question,
        studentAnswer: input.studentAnswer,
        correctAnswer: input.correctAnswer,
        difficulty: progress.level,
        source: input.source,
        recentMisses: progress.streakMisses,
        confidence: input.confidence,
        context: packContext,
      }),
    });
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        isRecord(data) && typeof data.error === "string"
          ? data.error
          : "The diagnosis service did not respond. Try again.",
      );
    }
    if (!isDiagnoseResponse(data)) throw new Error("The server sent an unexpected diagnosis. Try again.");
    applyDiagnosis(data.diagnosis, input);
    return data;
  }

  const adaptive: Adaptive = { topic, diagnose, recordQuiz, recordFollowUp, recordGuess };

  function resetProgress() {
    seen.current.clear();
    setProgress(EMPTY_PROGRESS);
  }

  const quizAccuracy = pct(progress.quizCorrect, progress.quizAttempts);
  const openGaps = progress.misconceptions.filter((item) => !item.resolved).length;

  return (
    <div className={`${font.className} relative isolate min-h-screen overflow-hidden bg-white text-black`}>
      {/* Atmosphere: dot grid + glowing orbs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0" style={DOT_GRID} />
        <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-violet-500/30 blur-3xl" />
        <div className="absolute right-[-8rem] top-40 h-96 w-96 rounded-full bg-fuchsia-500/25 blur-3xl" />
        <div className="absolute left-1/4 top-[55rem] h-96 w-96 rounded-full bg-cyan-400/25 blur-3xl" />
        <div className="absolute right-0 top-[95rem] h-96 w-96 rounded-full bg-amber-300/30 blur-3xl" />
        <div className="absolute -left-20 top-[130rem] h-96 w-96 rounded-full bg-pink-500/20 blur-3xl" />
      </div>

      {/* Nav */}
      <header className="sticky top-3 z-30 mx-auto mt-3 max-w-6xl px-4">
        <nav
          aria-label="Main"
          className={`${GLASS} flex items-center justify-between gap-2 rounded-2xl px-3 py-2 shadow-lg shadow-slate-900/[0.06] sm:px-4`}
        >
          <button
            type="button"
            onClick={() => goTo("home")}
            className={`flex shrink-0 items-center gap-2 rounded-xl font-bold text-slate-950 ${FOCUS}`}
            aria-label="TraceLearn home"
          >
            <span className="rounded-xl bg-gradient-to-br from-violet-700 to-fuchsia-600 p-1.5 text-white shadow-md shadow-violet-700/20">
              <GraduationCap className="h-4 w-4" />
            </span>
            <span className="hidden sm:inline">TraceLearn</span>
          </button>
          <div className="no-scrollbar -mr-1 flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl bg-slate-100/70 p-1">
            {VIEWS.map(({ id, label, icon: Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={label}
                  title={label}
                  aria-current={active ? "page" : undefined}
                  onClick={() => goTo(id)}
                  className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold transition sm:px-3 ${FOCUS} ${
                    active
                      ? "bg-slate-950 text-white shadow-md shadow-slate-950/20"
                      : "text-slate-600 hover:bg-white hover:text-slate-950 hover:shadow-sm"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden lg:inline">{label}</span>
                  {id === "progress" && progress.misconceptions.some((m) => !m.resolved) && (
                    <span aria-label="open misconceptions" className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main id="top" className="mx-auto max-w-6xl overflow-x-clip px-4 pb-12" style={{ "--dir": dir } as CSSProperties}>
        {/* HOME LOBBY: the main hub for the student's learning workspace. */}
        <div hidden={view !== "home"} className="view-enter pt-8">
          <section className="relative overflow-hidden rounded-[2rem] border border-violet-300/40 bg-slate-950 p-6 text-white shadow-2xl shadow-violet-950/20 sm:p-10">
            <div aria-hidden className="hero-grid pointer-events-none absolute inset-0" />
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-fuchsia-500/25 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-cyan-400/20 blur-3xl" />
            <div aria-hidden className="pointer-events-none absolute right-1/3 top-10 h-40 w-40 rounded-full bg-violet-500/25 blur-3xl" />
            <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-violet-100 backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5" /> Your learning space
                </span>
                <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
                  Welcome to{" "}
                  <GradientText
                    colors={["#ddd6fe", "#f5d0fe", "#a5f3fc", "#ddd6fe"]}
                    animationSpeed={9}
                    variant="linear"
                    className="font-bold"
                  >
                    TraceLearn.
                  </GradientText>
                </h1>
                <BlurText
                  text="Understand what you know, uncover what you don't, and make your next study session count — without making your whole life about studying."
                  animateBy="words"
                  direction="top"
                  delay={35}
                  stepDuration={0.28}
                  blur={6}
                  distance={18}
                  className="mt-4 max-w-xl text-base leading-relaxed text-violet-100 sm:text-lg"
                />
                <div className="mt-7 flex flex-wrap gap-3">
                  <button type="button" onClick={() => goTo("study")} className={`group inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-violet-50 ${FOCUS}`}>
                    Start studying <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                  <button type="button" onClick={() => goTo("progress")} className={`inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10 ${FOCUS}`}>
                    View my progress <TrendingUp className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-violet-200/90">
                  <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> No sign-up</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300" /> Free models</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-fuchsia-300" /> Saved in this browser</span>
                </div>
              </div>

              <div className="relative hidden rounded-3xl border border-white/15 bg-white/[0.07] p-4 shadow-2xl backdrop-blur-md md:block">
                <div className="flex items-center justify-between px-1 pb-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-violet-200">AI Council</p>
                    <p className="mt-0.5 text-sm font-bold text-white">Four specialists, one pack</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                    <span className="h-1.5 w-1.5 animate-status-pulse rounded-full bg-emerald-300" /> Ready
                  </span>
                </div>
                <ul className="space-y-2">
                  {AGENTS.map((agent) => {
                    const Icon = agent.icon;
                    return (
                      <li key={agent.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-950/30 px-3 py-2.5">
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm ${agent.gradient}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-white">{agent.label}</span>
                          <span className="block truncate text-xs text-violet-200/75">{agent.role}</span>
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-100/80">Parallel</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>

          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <article className={`${GLASS} group relative overflow-hidden rounded-2xl p-5 shadow-lg shadow-slate-900/[0.04] transition hover:-translate-y-0.5 hover:shadow-xl`}>
              <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-violet-600 to-indigo-500" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Quiz accuracy</p>
                  <p className="mt-2 text-3xl font-bold text-slate-950">
                    {quizAccuracy === null ? "—" : <CountUp to={quizAccuracy} suffix="%" duration={1.1} className="tabular-nums" />}
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700"><Target className="h-5 w-5" /></span>
              </div>
              <p className="mt-1 text-xs text-slate-500">{progress.quizAttempts} quiz answers recorded</p>
            </article>
            <article className={`${GLASS} group relative overflow-hidden rounded-2xl p-5 shadow-lg shadow-slate-900/[0.04] transition hover:-translate-y-0.5 hover:shadow-xl`}>
              <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-fuchsia-500 to-pink-500" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Open learning gaps</p>
                  <p className="mt-2 text-3xl font-bold text-slate-950">
                    <CountUp to={openGaps} duration={1.1} className="tabular-nums" />
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-100 text-fuchsia-700"><Lightbulb className="h-5 w-5" /></span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Misconceptions still to revisit</p>
            </article>
            <article className={`${GLASS} group relative overflow-hidden rounded-2xl p-5 shadow-lg shadow-slate-900/[0.04] transition hover:-translate-y-0.5 hover:shadow-xl`}>
              <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-cyan-500 to-sky-500" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Study packs</p>
                  <p className="mt-2 text-3xl font-bold text-slate-950">
                    <CountUp to={sessions.length} duration={1.1} className="tabular-nums" />
                  </p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700"><BookOpen className="h-5 w-5" /></span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Saved in this browser</p>
            </article>
          </section>

          <section className="mt-10">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-violet-700">Your workspace</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Where would you like to go?</h2>
                <p className="mt-1 text-sm text-slate-500">Study, practise, and review without losing your place.</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { id: "study" as const, icon: BookOpen, title: "Study Pack", desc: "Turn notes or a topic into a personalized study pack.", color: "text-violet-700", bg: "bg-violet-100" },
                { id: "quiz" as const, icon: ListChecks, title: "Quiz Master", desc: "Test your understanding and explain your answers.", color: "text-cyan-700", bg: "bg-cyan-100" },
                { id: "tutor" as const, icon: MessageCircleQuestion, title: "Socratic Tutor", desc: "Work through difficult ideas with guided questions.", color: "text-fuchsia-700", bg: "bg-fuchsia-100" },
                { id: "progress" as const, icon: TrendingUp, title: "Learning Progress", desc: "Review quiz results and misconceptions to revisit.", color: "text-emerald-700", bg: "bg-emerald-100" },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTo(item.id)}
                    className={`group flex flex-col rounded-3xl border border-slate-200/80 bg-white/85 p-5 text-left shadow-lg shadow-slate-900/[0.03] transition duration-200 hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl ${FOCUS}`}
                  >
                    <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${item.bg} ${item.color}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-[15px] font-bold text-slate-950">{item.title}</h3>
                    <p className="mt-1 flex-1 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-violet-800">
                      Open <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
            <div className={`${GLASS} rounded-3xl p-5 shadow-lg shadow-slate-900/[0.04] sm:p-6`}>
              <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-violet-700">Pick up where you left off</p><h2 className="mt-1 text-xl font-bold">Recent study packs</h2></div><button type="button" onClick={() => goTo("study")} className={`text-sm font-bold text-violet-800 hover:text-fuchsia-700 ${FOCUS}`}>New pack →</button></div>
              {sessions.length ? <div className="mt-4 space-y-2">{sessions.slice(0, 4).map((session) => <button key={session.id} type="button" onClick={() => { openSession(session); goTo("study"); }} className={`flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-white/70 p-3 text-left transition hover:border-violet-300 hover:bg-violet-50 ${FOCUS}`}><span className="min-w-0"><span className="block truncate text-sm font-semibold">{session.topic}</span><span className="mt-0.5 block text-xs text-slate-500">{new Date(session.createdAt).toLocaleDateString()}</span></span><ArrowRight className="h-4 w-4 shrink-0 text-violet-700" /></button>)}</div> : <div className="mt-4 rounded-xl border border-dashed border-violet-200 bg-violet-50/70 p-5"><p className="font-semibold">Your study space is ready.</p><p className="mt-1 text-sm text-slate-600">Generate your first StudyPack and it will appear here for quick access.</p><button type="button" onClick={() => goTo("study")} className={`mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2 text-sm font-semibold text-white ${FOCUS}`}>Create a study pack <ArrowRight className="h-4 w-4" /></button></div>}
            </div>
            <div className="flex flex-col rounded-3xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50 via-white to-cyan-50 p-5 shadow-lg shadow-emerald-900/[0.04] sm:p-6">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-100"><Heart className="h-5 w-5" /></span>
              <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-800">A gentle reminder</p>
              <h2 className="mt-1 text-xl font-bold text-slate-950">Progress isn&apos;t measured by hours alone.</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">A focused session, a corrected misconception, or taking a needed break can all be meaningful steps. Make a plan that works with your day, not against it.</p>
              <button type="button" onClick={() => goTo("how")} className={`mt-4 inline-flex items-center gap-2 text-sm font-bold text-emerald-900 hover:text-emerald-700 ${FOCUS}`}>Explore how TraceLearn works <ArrowRight className="h-4 w-4" /></button>
            </div>
          </section>
        </div>

        {/* STUDY view: hero + generator + summary and analogy. */}
        <div hidden={view !== "study"} className="view-enter">
        {/* Hero */}
        <section className="relative mt-6 overflow-hidden rounded-[2rem] border border-violet-200/60 bg-gradient-to-br from-violet-50 via-white to-fuchsia-50/70 px-6 py-10 text-center shadow-sm sm:px-10 sm:py-12">
          <div aria-hidden className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-violet-300/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -right-16 h-56 w-56 rounded-full bg-fuchsia-300/25 blur-3xl" />
          <div className="relative mx-auto max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-fuchsia-200 bg-white/80 px-4 py-1.5 text-xs font-bold text-fuchsia-900 shadow-sm backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> Built for Ryze Hacks 2026 — AI in Education
            </span>
            <h1 className="mx-auto mt-5 max-w-3xl text-3xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-5xl">
              It&apos;s not cramming harder —{" "}
              <GradientText
                colors={["#6d28d9", "#c026d3", "#0891b2", "#6d28d9"]}
                animationSpeed={10}
                variant="linear"
                className="font-bold"
              >
                it&apos;s studying smarter.
              </GradientText>
            </h1>
            <BlurText
              text="Paste your notes — or just a topic. Four AI agents team up to summarize, quiz, question, and explain it. One click, zero fluff."
              animateBy="words"
              direction="top"
              delay={30}
              stepDuration={0.25}
              blur={5}
              distance={16}
              className="mx-auto mt-4 max-w-xl justify-center text-base leading-relaxed text-slate-600 sm:text-lg"
            />
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#generator"
                className={`group inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-bold text-white shadow-xl shadow-slate-950/15 transition hover:-translate-y-0.5 hover:bg-violet-900 ${FOCUS}`}
              >
                Build my study pack
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </a>
              <button
                type="button"
                onClick={() => goTo("how")}
                className={`rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md ${FOCUS}`}
              >
                Meet the council
              </button>
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2 text-xs font-semibold">
              <span className="rounded-full border border-violet-200 bg-white/80 px-3 py-1 text-violet-900">4 agents</span>
              <span className="rounded-full border border-emerald-200 bg-white/80 px-3 py-1 text-emerald-900">Free models</span>
              <span className="rounded-full border border-amber-200 bg-white/80 px-3 py-1 text-amber-900">No sign-up</span>
              <span className="rounded-full border border-cyan-200 bg-white/80 px-3 py-1 text-cyan-900">1 click</span>
            </div>
          </div>
        </section>

        {/* Generator */}
        <section id="generator" className="scroll-mt-24">
          <form onSubmit={onSubmit} className={`${GLASS} overflow-hidden rounded-3xl shadow-xl shadow-violet-950/[0.06]`}>
            <div aria-hidden className="h-1.5" style={{ backgroundImage: RAINBOW }} />
            <div className="p-4 sm:p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="material" className="text-[15px] font-bold text-slate-950">
                  Paste your notes or type a topic
                </label>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-slate-500">
                  {material.length.toLocaleString("en-US")} / {MAX_INPUT_CHARS.toLocaleString("en-US")}
                </span>
              </div>
              <textarea
                id="material"
                value={material}
                onChange={(e: { target: { value: string } }) => setMaterial(e.target.value)}
                maxLength={MAX_INPUT_CHARS}
                rows={6}
                placeholder="e.g. Newton's third law — or a page of your biology notes"
                className={`w-full resize-y rounded-2xl border border-slate-200 bg-white p-4 text-[15px] leading-relaxed text-slate-900 shadow-inner outline-none transition placeholder:text-slate-400 hover:border-violet-300 focus:border-violet-600 focus:ring-4 focus:ring-violet-100 ${FOCUS}`}
              />

              <ContextPicker value={context} onChange={setContext} disabled={loading} />

              <p className="mb-2 mt-4 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <Zap className="h-3.5 w-3.5 text-amber-500" /> One-click demos — each builds a full study pack
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={loading}
                    onClick={() => void runStudy(preset.text)}
                    className={`group flex items-center gap-1.5 rounded-full border border-violet-200/70 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-900 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-100 hover:shadow-md disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
                  >
                    {preset.label}
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading || material.trim().length < 3}
                className={`group mt-5 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-slate-950 via-violet-900 to-fuchsia-800 bg-[length:200%_100%] bg-left py-3.5 font-bold text-white shadow-xl shadow-violet-950/15 transition-all duration-300 hover:-translate-y-0.5 hover:bg-right hover:shadow-2xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                {loading ? "The council is meeting…" : "Generate Study Pack"}
                {!loading && <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />}
              </button>
            </div>
          </form>

          <HistoryDrawer sessions={sessions} onOpen={openSession} onClear={() => setConfirmClearAll(true)} />

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-sm text-rose-900 shadow-sm"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="leading-relaxed">{error}</p>
            </div>
          )}

          {loading && <CouncilStatus council={council} />}

          {pack && (
            <div id="results" className="mt-8 scroll-mt-24">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200/70 bg-white/85 p-3.5 text-sm text-violet-950 shadow-sm backdrop-blur">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="flex items-center gap-1.5 font-medium">
                    <Sparkles className="h-4 w-4 text-violet-600" /> Pack ready. Practise it in its own space:
                  </p>
                  <button
                    type="button"
                    onClick={() => downloadPackMarkdown(pack, topic || packMaterial)}
                    className={`rounded-lg border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-violet-900 transition hover:bg-violet-50 ${FOCUS}`}
                  >
                    Export Markdown
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => goTo("quiz")}
                    className={`flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-900 ${FOCUS}`}
                  >
                    <ListChecks className="h-4 w-4" /> Quizzes
                  </button>
                  <button
                    type="button"
                    onClick={() => goTo("tutor")}
                    className={`flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-violet-300 ${FOCUS}`}
                  >
                    <MessageCircleQuestion className="h-4 w-4" /> Tutor
                  </button>
                </div>
              </div>
              {(["summary", "analogy"] as const).map((id) => (
                <div
                  key={`${packId}-${id}`}
                  className={`${GLASS} mt-4 rounded-3xl border-l-4 p-5 shadow-xl shadow-slate-900/[0.04] sm:p-6 ${getAgent(id).stripe}`}
                >
                  <SectionLabel id={id} />
                  <AgentPanel id={id} pack={pack} adaptive={adaptive} />
                </div>
              ))}
            </div>
          )}
        </section>
        </div>

        {/* QUIZ view. Kept mounted (hidden, not removed) so answers survive switching views. */}
        <div hidden={view !== "quiz"} className="view-enter pt-10">
          <ViewHeading id="quiz" title="Quizzes" sub="Pick an answer, then explain why. Wrong or shaky reasoning gets a Socratic question and a follow-up." />
          {pack ? (
            <div key={`quiz-${packId}`} className={`${GLASS} rounded-3xl border-l-4 p-4 shadow-xl shadow-slate-900/[0.04] sm:p-6 ${getAgent("quiz").stripe}`}>
              <AgentPanel id="quiz" pack={pack} adaptive={adaptive} />
            </div>
          ) : (
            <NeedPack what="your quiz" onGo={() => goTo("study")} />
          )}
        </div>

        {/* TUTOR view */}
        <div hidden={view !== "tutor"} className="view-enter pt-10">
          <ViewHeading id="tutor" title="Socratic Tutor" sub="Explain your thinking in your own words. The council diagnoses the reasoning, not just the answer." />
          {pack ? (
            <div key={`tutor-${packId}`} className={`${GLASS} rounded-3xl border-l-4 p-4 shadow-xl shadow-slate-900/[0.04] sm:p-6 ${getAgent("tutor").stripe}`}>
              <AgentPanel id="tutor" pack={pack} adaptive={adaptive} />
            </div>
          ) : (
            <NeedPack what="your tutor questions" onGo={() => goTo("study")} />
          )}
        </div>

        {/* PROGRESS view */}
        {/* WELL-BEING view */}
        <div hidden={view !== "wellbeing"} className="view-enter pt-10">
          <ViewHeading id="wellbeing" title="Well-being & Study Pacing" sub="Optional check-ins, private reflections, sustainable study sessions, and Survival Mode." />
          <StudentWellbeingSystem />
        </div>

        <div hidden={view !== "progress"} className="view-enter pt-10">
          <ViewHeading id="progress" title="Your progress" sub="What the council has noticed about your thinking, saved in this browser only." />
          <ProgressPanel progress={progress} onReset={resetProgress} />
        </div>

        {/* HOW IT WORKS view */}
        <div hidden={view !== "how"} className="view-enter pt-10">
          <ViewHeading id="how" title="How it works" sub="Four specialists build the pack. One diagnosis loop checks how you think." />
        {/* Features */}
        <section className="pt-6">
          <SectionTitle
            badge="Why it works"
            title="Three ways to actually learn it"
            sub="Reading notes again feels productive — it isn't. Active recall is."
          />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article
                key={f.title}
                className={`rounded-3xl border border-l-4 border-slate-200/80 bg-white p-6 shadow-lg transition duration-200 hover:-translate-y-0.5 hover:shadow-2xl ${f.stripe}`}
              >
                <p className="text-3xl" aria-hidden>{f.emoji}</p>
                <h3 className="mt-3 text-lg font-bold">{f.title}</h3>
                <Bullets items={f.items} />
              </article>
            ))}
          </div>
        </section>

        {/* Bento */}
        <section className="pt-20">
          <SectionTitle
            badge="The council"
            title="Four specialists. One study pack."
            sub="Each agent has a single job — and they all run at the same time."
          />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <BentoAgent agent={BENTO_AGENTS[0]} />

            <div className="overflow-hidden rounded-3xl bg-slate-950 shadow-2xl md:col-span-2 md:row-span-2">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <div className="flex items-center gap-2" aria-hidden>
                  <span className="h-3 w-3 rounded-full bg-red-500" />
                  <span className="h-3 w-3 rounded-full bg-yellow-400" />
                  <span className="h-3 w-3 rounded-full bg-green-500" />
                </div>
                <p className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Terminal className="h-3.5 w-3.5" /> council.log
                </p>
                <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[10px] font-bold uppercase text-black">
                  Demo — sample log
                </span>
              </div>
              <div className="h-1" aria-hidden style={{ backgroundImage: RAINBOW }} />
              <pre className="overflow-x-auto p-5 font-mono text-xs leading-7 sm:text-sm">
                {TERMINAL_LINES.map((line) => (
                  <code key={line.t} className={`block ${line.c}`}>
                    {line.t}
                  </code>
                ))}
              </pre>
              <p className="border-t border-white/10 px-5 py-3 text-xs text-slate-400">
                Illustration only — this isn&apos;t streamed from the live backend.
              </p>
            </div>

            <BentoAgent agent={BENTO_AGENTS[1]} />
            <BentoAgent agent={BENTO_AGENTS[2]} />
            <BentoAgent agent={BENTO_AGENTS[3]} />

            <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-violet-800 via-fuchsia-600 to-pink-500 p-6 text-white shadow-2xl transition duration-200 hover:-translate-y-0.5">
              <Zap className="h-6 w-6" />
              <div>
                <p className="mt-6 text-xl font-bold">Runs on free models — $0 to operate</p>
                <p className="mt-1 text-sm text-white/90">Via OpenRouter, with automatic fallbacks.</p>
              </div>
            </div>
          </div>
        </section>

        </div>
      </main>

      <footer className="mt-12 border-t border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div aria-hidden className="h-0.5 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-400 opacity-60" />
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-slate-600 sm:flex-row">
          <p className="flex items-center gap-2 font-semibold text-slate-950">
            <span className="rounded-lg bg-gradient-to-br from-violet-700 to-fuchsia-600 p-1 text-white"><GraduationCap className="h-3.5 w-3.5" /></span>
            TraceLearn
            <span className="font-normal text-slate-500">— a Ryze Hacks 2026 project</span>
          </p>
          <div className="flex gap-5 text-xs font-medium">
            <a href="#" className={`rounded hover:text-violet-700 ${FOCUS}`}>Terms (placeholder)</a>
            <a href="#" className={`rounded hover:text-violet-700 ${FOCUS}`}>Privacy (placeholder)</a>
          </div>
        </div>
        <p className="mx-auto max-w-2xl px-4 pb-6 text-center text-xs leading-relaxed text-slate-500">
          Notes you paste are sent to third-party AI models via OpenRouter. AI can make mistakes. Built for Diploma Engineers and NextGen Innovators.
        </p>
      </footer>
      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className={`no-print fixed bottom-5 right-5 z-40 rounded-full border border-white/15 bg-slate-950 px-4 py-2 text-xs font-semibold text-white shadow-xl shadow-slate-950/20 transition hover:-translate-y-0.5 hover:bg-violet-800 ${FOCUS}`}
        >
          ↑ Top
        </button>
      )}

      {confirmClearAll && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-sessions-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmClearAll(false);
          }}
        >
          <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 id="clear-sessions-title" className="text-lg font-bold text-slate-950">Clear all past sessions?</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">This removes all saved study packs from this browser. Your well-being data is not affected.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setConfirmClearAll(false)} className={`rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 ${FOCUS}`}>Cancel</button>
              <button type="button" onClick={() => { setSessions([]); setConfirmClearAll(false); }} className={`rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 ${FOCUS}`}>Clear all</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BentoAgent({ agent }: { agent: (typeof BENTO_AGENTS)[number] }) {
  const Icon = agent.icon;
  return (
    <article
      className={`${GLASS} rounded-3xl border-l-4 p-5 shadow-lg shadow-slate-900/[0.03] transition duration-200 hover:-translate-y-0.5 hover:shadow-xl sm:p-6 ${agent.color}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-xl bg-gradient-to-br from-slate-900 to-slate-700 p-2 text-white shadow-sm">
          <Icon className="h-5 w-5" />
        </span>
        <span className="truncate rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
          {agent.model}
        </span>
      </div>
      <h3 className="mt-4 text-base font-bold text-slate-950">{agent.name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-slate-600">{agent.text}</p>
    </article>
  );
}
