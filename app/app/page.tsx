"use client";

import { CouncilStatus, startCouncil, type CouncilState } from "@/components/CouncilStatus";
import { AGENTS, getAgent, type AgentId } from "@/components/agentMeta";
import { packToMarkdown } from "@/lib/exportMarkdown";
import { requestAgent, requestStudyPack } from "@/lib/client/studyRequests";
import StudentWellbeingSystem from "@/components/StudentWellbeingSystem";
import { MisconceptionReport, type DiagnosisBreakdown } from "@/components/MisconceptionReport";
import { MindMap } from "@/components/MindMap";
import { ContextPicker, toRequestContext, useStoredContext } from "@/components/ContextPicker";
import { WorkspaceShell, type WorkspaceViewId } from "@/components/workspace/Shell";
import { Dashboard } from "@/components/workspace/Dashboard";
import { DiagnosisWorkspace } from "@/components/workspace/DiagnosisWorkspace";
import { MindMapWorkspace } from "@/components/workspace/MindMapWorkspace";
import { TypewriterText } from "@/components/TypewriterText";
import { FormEvent, useEffect, useId, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  History,
  Lightbulb,
  Loader2,
  MessageCircleQuestion,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Terminal,
  Trash2,
  TrendingUp,
  XCircle,
  Zap,
} from "lucide-react";
import type { Confidence } from "@/lib/contracts";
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

const MAX_INPUT_CHARS = 12_000;

const PRESETS = [
  { label: "Newton's laws of motion", text: "Newton's laws of motion — inertia, F = ma, and action–reaction pairs" },
  { label: "Photosynthesis", text: "Photosynthesis — light reactions, the Calvin cycle, and where a plant's mass comes from" },
  { label: "Why we have seasons", text: "The seasons — Earth's axial tilt, angle of sunlight, and day length" },
];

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
/* Views and navigation                                                */
/* ------------------------------------------------------------------ */

const VIEWS: { id: WorkspaceViewId; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "study", label: "AI Council" },
  { id: "diagnosis", label: "Reasoning Diagnosis" },
  { id: "mindmap", label: "Mind Maps" },
  { id: "progress", label: "Progress" },
  { id: "wellbeing", label: "Well-being" },
  { id: "how", label: "How it works" },
];
const VIEW_IDS = VIEWS.map((v) => v.id);

const HASH_ROUTES: Record<string, { view: WorkspaceViewId; agent?: AgentId }> = {
  "": { view: "dashboard" },
  home: { view: "dashboard" },
  dashboard: { view: "dashboard" },
  study: { view: "study" },
  council: { view: "study" },
  quiz: { view: "study", agent: "quiz" },
  tutor: { view: "study", agent: "tutor" },
  diagnosis: { view: "diagnosis" },
  mindmap: { view: "mindmap" },
  "mind-maps": { view: "mindmap" },
  progress: { view: "progress" },
  wellbeing: { view: "wellbeing" },
  how: { view: "how" },
};

function parseHash(hash: string): { view: WorkspaceViewId; agent?: AgentId } | null {
  const key = hash.replace(/^#/, "").toLowerCase();
  return HASH_ROUTES[key] ?? null;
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
    correct: "border-[var(--good)] bg-[var(--good-wash)]",
    wrong: "border-[var(--bad)] bg-[var(--bad-wash)]",
    dim: "border-[var(--line)] opacity-55",
    idle: "border-[var(--line-strong)] bg-white hover:border-[var(--ink)] hover:bg-[var(--accent-wash)]/60",
  }[state];

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition duration-150 disabled:cursor-default ${look}`}
    >
      <span className="leading-relaxed">{text}</span>
      {state === "correct" && <CheckCircle2 aria-label="Correct" className="h-5 w-5 shrink-0 text-[var(--good)]" />}
      {state === "wrong" && <XCircle aria-label="Incorrect" className="h-5 w-5 shrink-0 text-[var(--bad)]" />}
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
      <span className="ws-label">How sure are you?</span>
      {(Object.keys(CONFIDENCE_LABEL) as Confidence[]).map((key) => (
        <button
          key={key}
          type="button"
          disabled={disabled}
          aria-pressed={value === key}
          onClick={() => onChange(value === key ? undefined : key)}
          className={`rounded-full border px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
            value === key
              ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--ivory)]"
              : "border-[var(--line-strong)] bg-white text-[var(--ink)] hover:border-[var(--ink)]"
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
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        value={text}
        onChange={(e: { target: { value: string } }) => setText(e.target.value)}
        rows={2}
        placeholder={placeholder}
        className="ws-field w-full p-3 text-sm leading-relaxed"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => {
            onSubmit(text.trim());
            setText("");
          }}
          className="ws-btn ws-btn-primary min-h-10 px-4 py-2 text-sm"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Target className="h-4 w-4" aria-hidden />}
          {submitLabel}
        </button>
        {onGuess && (
          <button
            type="button"
            disabled={busy}
            onClick={onGuess}
            className="ws-btn ws-btn-secondary min-h-10 px-3 py-2 text-sm"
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
    <div className="mt-4 rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--accent)] bg-white p-4 sm:p-5">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-wash)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[var(--accent-ink)]">
        <Target className="h-3 w-3" aria-hidden />
        Targeted follow-up
      </p>
      <p className="mt-2.5 font-semibold leading-relaxed">{question.question}</p>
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
        <p role="status" className="mt-3 rounded-lg bg-[var(--ivory)] p-3 text-sm leading-relaxed text-[var(--ink)]">
          <strong>
            {chosen === question.correctIndex ? "Nailed it — misconception cleared. " : "Not yet — "}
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
      <p role="status" className="mt-3 flex items-center gap-2 text-sm font-medium text-[var(--muted)]">
        <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-ink)]" aria-hidden />
        Diagnosing your reasoning — checking the thinking, not just the answer…
      </p>
    );
  }

  if (state.status === "error") {
    return (
      <p
        role="alert"
        className="mt-3 flex gap-2 rounded-lg border border-[var(--bad)]/25 bg-[var(--bad-wash)] p-3 text-sm leading-relaxed text-[var(--bad)]"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {state.message}
      </p>
    );
  }

  const { diagnosis: d, model } = state.result;
  const badge =
    d.diagnosisStatus === "correct"
      ? { cls: "bg-[var(--good-wash)] text-[var(--good)]", text: "Correct reasoning", icon: CheckCircle2 }
      : d.diagnosisStatus === "misconception_detected"
        ? {
            cls: "bg-[var(--bad-wash)] text-[var(--bad)]",
            text: `Misconception: ${d.misconceptionLabel ?? "unnamed"}`,
            icon: AlertTriangle,
          }
        : {
            cls: "bg-[var(--accent-wash)] text-[var(--accent-ink)]",
            text: "Insufficient evidence — explain your step",
            icon: AlertTriangle,
          };
  const BadgeIcon = badge.icon;

  return (
    <div className="mt-4 rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--accent)] bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${badge.cls}`}>
          <BadgeIcon className="h-3.5 w-3.5" aria-hidden />
          {badge.text}
        </span>
        <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
          {NEXT_LABEL[d.nextDifficulty]}
        </span>
      </div>
      <p className="mt-3 leading-relaxed text-[var(--ink)]">{d.reasoningExplanation}</p>

      {d.diagnosisStatus === "insufficient_evidence" && (
        <p className="mt-3 text-sm font-medium text-[var(--accent-ink)]">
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
        <div className="mt-4 rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--accent)] bg-[var(--accent-wash)]/70 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent-ink)]">
            <Lightbulb className="h-3.5 w-3.5" aria-hidden />
            Think about this first
          </p>
          <p className="mt-1.5 font-semibold leading-relaxed text-[var(--ink)]">{d.socraticPrompt}</p>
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

      <p className="mt-3 text-xs text-[var(--muted)]">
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

function TutorQuestionCard({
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
    <li className="rounded-xl border border-[var(--line)] border-l-2 border-l-emerald-700 bg-white p-4 sm:p-5">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-emerald-900">
        <MessageCircleQuestion className="h-3 w-3" aria-hidden />
        Step {index + 1}
      </p>
      <p className="mt-2.5 font-semibold leading-relaxed">{item.question}</p>
      <textarea
        aria-label={`Your answer to step ${index + 1}`}
        value={text}
        onChange={(e: { target: { value: string } }) => setText(e.target.value)}
        placeholder="Try it yourself first — explain your thinking, then check it."
        rows={3}
        className="ws-field mt-3 w-full p-3 text-sm leading-relaxed"
      />
      <div className="mt-3">
        <ConfidencePicker value={confidence} onChange={setConfidence} disabled={busy} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => check(text.trim())}
          className="ws-btn ws-btn-primary min-h-10 px-4 py-2 text-sm"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Target className="h-4 w-4" aria-hidden />}
          {busy ? "Checking…" : "Check my reasoning"}
          {!busy && <ArrowRight className="h-4 w-4" aria-hidden />}
        </button>
        <details className="text-sm">
          <summary className="cursor-pointer font-semibold text-[var(--accent-ink)]">Show hint</summary>
          <p className="mt-2 rounded-lg bg-[var(--accent-wash)] p-3 leading-relaxed text-[var(--ink)]">
            {item.hint}
          </p>
        </details>
      </div>

      <DiagnosisCard state={diag} adaptive={adaptive} onRethink={(answer, label) => check(answer, label)} />
    </li>
  );
}

function TutorView({ questions, adaptive }: { questions: TutorQuestion[]; adaptive: Adaptive }) {
  return (
    <ol className="space-y-4">
      {questions.map((item, i) => (
        <TutorQuestionCard key={i} item={item} index={i} adaptive={adaptive} />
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
    <fieldset className="rounded-xl border border-[var(--line)] border-l-2 border-l-sky-700 bg-white p-4 sm:p-5">
      <legend className="px-1.5 text-[11px] font-bold uppercase tracking-wide text-sky-800">
        Question {index + 1}
      </legend>
      <p className="font-semibold leading-relaxed">{q.question}</p>
      {!locked && (
        <div className="mt-3">
          <ConfidencePicker value={confidence} onChange={setConfidence} />
        </div>
      )}
      <div className="mt-3 space-y-2">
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
        <p role="status" className="mt-3 rounded-lg bg-[var(--ivory)] p-3 text-sm leading-relaxed text-[var(--ink)]">
          <strong>{wrong ? "Not quite — " : "Correct. "}</strong>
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
      {guessed && (
        <p className="mt-3 text-sm text-[var(--muted)]">Marked as a guess — it won&apos;t count toward mastery.</p>
      )}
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
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-[var(--muted)]">
        Pick an answer, then explain why. Wrong or shaky reasoning gets a Socratic question and a follow-up.
      </p>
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
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--ink)] p-4 text-[var(--ivory)] sm:p-5">
          <div>
            <p className="ws-label !text-[var(--accent-soft)]">Quiz complete</p>
            <p className="serif mt-1 text-2xl leading-tight">
              You scored {score} / {questions.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setRound((n) => n + 1);
            }}
            className="ws-btn ws-btn-accent min-h-10 px-4 py-2 text-sm"
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            Retry quiz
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

function SummaryView({ summary }: { summary: Summary }) {
  const [view, setView] = useState<"list" | "map">("list");

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="serif text-2xl leading-tight">{summary.title}</h3>
        <div className="flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--ivory)] p-1">
          <button
            type="button"
            onClick={() => setView("list")}
            aria-pressed={view === "list"}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              view === "list"
                ? "bg-[var(--ink)] text-[var(--ivory)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            Key points
          </button>
          <button
            type="button"
            onClick={() => setView("map")}
            aria-pressed={view === "map"}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              view === "map"
                ? "bg-[var(--ink)] text-[var(--ivory)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            Mind map
          </button>
        </div>
      </div>

      {view === "map" ? (
        <MindMap topic={summary.title} bullets={summary.bullets} />
      ) : (
        <ol className="divide-y divide-[var(--line)]">
          {summary.bullets.map((bullet, i) => (
            <li key={i} className="flex gap-4 py-3.5 first:pt-0 last:pb-0">
              <span className="font-mono text-xs font-semibold text-[var(--accent-ink)]">
                {String(i + 1).padStart(2, "0")}
              </span>
              <p className="leading-relaxed text-[var(--ink)]">{bullet}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Plain-text version of one agent's output, for the copy button. */
function buildAgentText(id: AgentId, pack: StudyPack): string | null {
  if (id === "summary") {
    if (!pack.summary.ok) return null;
    const s = pack.summary.data;
    return [s.title, "", ...s.bullets.map((b, i) => `${i + 1}. ${b}`)].join("\n");
  }
  if (id === "tutor") {
    if (!pack.tutor.ok) return null;
    return pack.tutor.data.map((q, i) => `${i + 1}. ${q.question}\nHint: ${q.hint}`).join("\n\n");
  }
  if (id === "quiz") {
    if (!pack.quiz.ok) return null;
    return pack.quiz.data
      .map((q, i) => {
        const options = q.options
          .map((option, oi) => `   ${String.fromCharCode(65 + oi)}. ${option}`)
          .join("\n");
        const answer = String.fromCharCode(65 + q.correctIndex);
        return `${i + 1}. ${q.question}\n${options}\nAnswer: ${answer}\n${q.explanation}`;
      })
      .join("\n\n");
  }
  if (!pack.analogy.ok) return null;
  return pack.analogy.data;
}

function CopyButton({ getText, label = "Copy response" }: { getText: () => string | null; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const text = getText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard can be blocked (insecure context). Fall back to a hidden textarea.
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        return;
      }
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-live="polite"
      className="ws-btn ws-btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[var(--good)]" aria-hidden />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden />
      )}
      {copied ? "Copied" : label}
    </button>
  );
}

function AgentPanel({
  id,
  pack,
  adaptive,
  retrying,
  onRetry,
}: {
  id: AgentId;
  pack: StudyPack;
  adaptive: Adaptive;
  retrying: AgentId | null;
  onRetry: (id: AgentId) => void;
}) {
  const result = pack[id];

  if (!result.ok) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--bad)]/25 bg-[var(--bad-wash)] p-4 text-[var(--bad)] sm:p-5"
      >
        <div className="flex gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="font-semibold">This agent could not finish.</p>
            <p className="mt-1 text-sm leading-relaxed">{result.error}</p>
            <p className="mt-1.5 text-xs leading-relaxed opacity-80">
              Free models can be busy or hit their quota. Try this agent again, or generate a new pack.
            </p>
            <button
              type="button"
              onClick={() => onRetry(id)}
              disabled={retrying === id}
              className="ws-btn ws-btn-primary mt-3 min-h-10 px-4 py-2 text-xs"
            >
              {retrying === id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
              )}
              {retrying === id ? "Retrying…" : "Retry this agent"}
            </button>
          </div>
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
        <div className="rounded-xl border border-[var(--line)] bg-white p-4 sm:p-5">
          <TypewriterText
            text={pack.analogy.data}
            className="whitespace-pre-wrap text-[15px] leading-7 text-[var(--ink)]"
          />
        </div>
      )}
      {(() => {
        const copyText = buildAgentText(id, pack);
        return copyText ? (
          <div className="mt-4 flex justify-end">
            <CopyButton getText={() => copyText} />
          </div>
        ) : null;
      })()}
      <p className="mt-5 flex items-start gap-2 border-t border-[var(--line)] pt-4 text-xs leading-relaxed text-[var(--muted)]">
        <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--good)]" />
        <span>
          Answered by <span className="font-semibold text-[var(--ink)]">{result.model}</span> — AI can be wrong,
          so check important facts against your notes.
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
        <span className="text-[var(--ink)]">
          {value === null ? "—" : `${value}%`}{" "}
          <span className="text-xs text-[var(--muted)]">{detail}</span>
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? 0}
        className="mt-1.5 h-2 overflow-hidden rounded-full border border-[var(--line)] bg-[var(--ivory)]"
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
          style={{ width: `${value ?? 0}%` }}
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
    <section aria-labelledby="progress-record-title" className="ws-surface overflow-hidden rounded-xl">
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="ws-label">Learning record</p>
            <h2 id="progress-record-title" className="serif mt-1 flex items-center gap-2 text-2xl leading-tight">
              <TrendingUp className="h-5 w-5 text-[var(--accent-ink)]" aria-hidden />
              What the council has noticed
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-3 py-1 text-xs font-bold text-[var(--ink)]">
              Difficulty: {LEVEL_LABEL[progress.level]}
            </span>
            <button
              type="button"
              onClick={onReset}
              disabled={empty && progress.level === "medium"}
              className="ws-btn ws-btn-secondary min-h-9 px-3 py-1.5 text-xs"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-3">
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
          <p className="mt-4 text-xs text-[var(--muted)]">
            {progress.guesses} quiz answer{progress.guesses === 1 ? "" : "s"} flagged as guesses — worth
            revisiting.
          </p>
        )}

        {topics.length > 0 && (
          <div className="mt-6 rounded-xl border border-[var(--line)] bg-white p-4">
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
          <p className="mt-6 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)]/60 p-4 text-sm leading-relaxed text-[var(--muted)]">
            Nothing tracked yet — get a quiz question wrong (or explain your reasoning in the Socratic Tutor)
            and the council will start mapping what to work on. Saved in this browser only.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--bad)] bg-white p-4 sm:p-5">
              <h3 className="text-sm font-bold">Still struggling with</h3>
              {open.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--good)]">Nothing open — nice work.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {open.map((m) => (
                    <li key={m.key} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-medium">{m.label}</span>
                      <span className="rounded-full bg-[var(--ivory)] px-2 py-0.5 text-xs text-[var(--muted)]">
                        {m.topic || "General"}
                      </span>
                      {m.count >= 2 && (
                        <span className="rounded-full bg-[var(--bad-wash)] px-2 py-0.5 text-xs font-bold text-[var(--bad)]">
                          Recurring ×{m.count}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--good)] bg-white p-4 sm:p-5">
              <h3 className="text-sm font-bold">Improved after follow-up</h3>
              {improved.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--muted)]">
                  Answer a targeted follow-up correctly to clear one.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {improved.map((m) => (
                    <li key={m.key} className="flex flex-wrap items-center gap-2 text-sm">
                      <Check className="h-4 w-4 shrink-0 text-[var(--good)]" aria-hidden />
                      <span className="font-medium">{m.label}</span>
                      <span className="rounded-full bg-[var(--ivory)] px-2 py-0.5 text-xs text-[var(--muted)]">
                        {m.topic || "General"}
                      </span>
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
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? sessions.filter(
        (s) =>
          s.topic.toLowerCase().includes(needle) || s.material.toLowerCase().includes(needle),
      )
    : sessions;

  return (
    <div className="ws-surface mt-4 rounded-xl">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="past-sessions"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-[var(--accent-wash)]/50"
      >
        <span className="flex items-center gap-2">
          <History className="h-4 w-4 text-[var(--accent-ink)]" aria-hidden />
          Past sessions
          <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-2 py-0.5 text-xs font-bold text-[var(--muted)]">
            {sessions.length}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div id="past-sessions" className="border-t border-[var(--line)] p-4">
          {sessions.length === 0 ? (
            <p className="text-sm leading-relaxed text-[var(--muted)]">
              No sessions yet — generate a study pack and it will be saved here, in this browser only.
            </p>
          ) : (
            <>
              <div className="relative mb-3">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
                  aria-hidden
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e: { target: { value: string } }) => setQuery(e.target.value)}
                  placeholder="Search past sessions by topic or notes"
                  aria-label="Search past sessions"
                  className="ws-field min-h-10 w-full py-2 pl-9 pr-3 text-sm"
                />
              </div>
              {filtered.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[var(--line-strong)] bg-[var(--ivory)]/60 p-4 text-sm text-[var(--muted)]">
                  No sessions match “{query.trim()}”.
                </p>
              ) : (
              <ul className="space-y-2">
                {filtered.map((s) => {
                  const okCount = [s.pack.summary, s.pack.tutor, s.pack.quiz, s.pack.analogy].filter(
                    (a) => a.ok,
                  ).length;
                  return (
                    <li
                      key={s.id}
                      className="group flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--line)] bg-white p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{s.topic}</p>
                        <p className="text-xs text-[var(--muted)]">
                          {new Date(s.createdAt).toLocaleString()} · {okCount}/4 agents
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpen(s)}
                        className="ws-btn ws-btn-primary min-h-9 px-3 py-1.5 text-xs"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
              )}
              <button
                type="button"
                onClick={onClear}
                className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-[var(--bad)] hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Clear all sessions
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* How it works content                                                */
/* ------------------------------------------------------------------ */

const FEATURES = [
  {
    icon: Lightbulb,
    title: "Understand, don't memorize",
    items: ["Key ideas boiled down to 5 bullets", "Works on a topic name or pages of notes", "Plain language, no jargon walls"],
  },
  {
    icon: Target,
    title: "Practice that pushes back",
    items: ["Socratic questions with hidden hints", "Instant-feedback multiple-choice quiz", "Retry until it sticks"],
  },
  {
    icon: BookOpen,
    title: "Ideas that stick",
    items: ["One memorable analogy for the hardest concept", "Shows where the analogy breaks down", "Four agents working in parallel"],
  },
];

const BENTO_AGENTS = [
  { id: "summary" as const, model: "gemma-4-31b-it:free" },
  { id: "tutor" as const, model: "nemotron-3.5-lightning:free" },
  { id: "quiz" as const, model: "gemma-4-31b-it:free" },
  { id: "analogy" as const, model: "openrouter/free" },
];

const TERMINAL_LINES = [
  { c: "text-[var(--muted)]", t: '$ TraceLearn --topic "Bernoulli\'s principle"' },
  { c: "text-sky-300", t: "[council] dispatching 4 agents in parallel…" },
  { c: "text-amber-300", t: "[summarizer] ✓ 5 key concepts extracted" },
  { c: "text-emerald-300", t: "[tutor]      ✓ 3 Socratic questions ready" },
  { c: "text-cyan-300", t: "[quiz]       ✓ 3 questions validated" },
  { c: "text-rose-300", t: "[analogy]    ✓ analogy drafted" },
  { c: "text-[var(--ivory)]", t: "[council] study pack ready" },
];

function BentoAgent({ agent }: { agent: (typeof BENTO_AGENTS)[number] }) {
  const meta = getAgent(agent.id);
  const Icon = meta.icon;
  return (
    <article className="ws-surface rounded-xl p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--ink)] text-[var(--ivory)]">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <span className="truncate rounded-full border border-[var(--line)] bg-[var(--ivory)] px-2.5 py-1 font-mono text-[10px] text-[var(--muted)]">
          {agent.model}
        </span>
      </div>
      <h3 className="mt-4 text-base font-bold">{meta.label}</h3>
      <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{meta.description}</p>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function WorkspacePage() {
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
  const [view, setView] = useState<WorkspaceViewId>("dashboard");
  const [agent, setAgent] = useState<AgentId>("summary");
  const [retrying, setRetrying] = useState<AgentId | null>(null);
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

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 360);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setProgress(loadProgress());
      setSessions(loadSessions());
      const parsed = parseHash(window.location.hash);
      if (parsed) {
        if (parsed.view !== "dashboard") setView(parsed.view);
        if (parsed.agent) setAgent(parsed.agent);
      }
      setHydrated(true);
    }, 0);
    // Browser Back/Forward move between views, because every view change adds a history entry.
    const onPop = () => {
      const parsed = parseHash(window.location.hash) ?? { view: "dashboard" as WorkspaceViewId };
      const next = parsed.view;
      setView((prev) => {
        setDir(VIEW_IDS.indexOf(next) >= VIEW_IDS.indexOf(prev) ? 1 : -1);
        return next;
      });
      if (parsed.agent) setAgent(parsed.agent);
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("popstate", onPop);
    };
  }, []);

  useEffect(() => {
    document.title = `${VIEWS.find((v) => v.id === view)?.label ?? "Dashboard"} · TraceLearn`;
  }, [view]);

  useEffect(() => {
    if (!confirmClearAll) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConfirmClearAll(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmClearAll]);

  function goTo(next: WorkspaceViewId) {
    if (next === view) return;
    setDir(VIEW_IDS.indexOf(next) > VIEW_IDS.indexOf(view) ? 1 : -1);
    setView(next);
    window.history.pushState(null, "", `#${next}`);
    window.scrollTo({ top: 0 });
    // Move keyboard and screen-reader focus to the new view's heading.
    window.requestAnimationFrame(() => document.getElementById(`view-${next}-title`)?.focus());
  }

  function openAgent(id: AgentId) {
    setAgent(id);
    if (view !== "study") goTo("study");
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
      const data = await requestStudyPack(text, requestContext, (agentId, outcome) => {
        setCouncil((prev) => ({ ...prev, [agentId]: { state: outcome.state, ms: outcome.ms } }));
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

  async function retryAgent(id: AgentId) {
    if (!pack || retrying) return;
    setRetrying(id);
    setCouncil((prev) => ({ ...prev, [id]: { state: "working" } }));
    const startedAt = nowMs();
    const result = await requestAgent(id, packMaterial, packContext);
    setCouncil((prev) => ({
      ...prev,
      [id]: { state: result.ok ? "done" : "failed", ms: Math.max(1, nowMs() - startedAt) },
    }));
    setPack((prev) => (prev ? ({ ...prev, [id]: result } as StudyPack) : prev));
    setRetrying(null);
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
    setAgent("summary");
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

  const openGaps = progress.misconceptions.filter((item) => !item.resolved).length;
  const studyContextText = [
    packContext?.subject ?? context.subject,
    packContext?.level ?? context.level,
    packContext?.topicHint ?? context.topicHint ?? topic,
  ]
    .filter(Boolean)
    .join(" · ");

  function focusGenerator() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => document.getElementById("material")?.focus(), 250);
  }

  return (
    <>
      <WorkspaceShell view={view} dir={dir} openGaps={openGaps} onNavigate={goTo}>
        {/* DASHBOARD */}
        <div hidden={view !== "dashboard"} className="view-enter">
          <Dashboard
            progress={progress}
            sessions={sessions}
            pack={pack}
            topic={topic}
            contextSubject={context.subject}
            onNavigate={goTo}
            onOpenAgent={openAgent}
            onOpenSession={(session) => {
              const match = sessions.find((s) => s.id === session.id) ?? session;
              openSession(match);
              goTo("study");
            }}
          />
        </div>

        {/* AI COUNCIL WORKSPACE */}
        <div hidden={view !== "study"} className="view-enter">
          <header className="ws-rise border-b border-[var(--line)] pb-6">
            <p className="ws-label">Study workspace</p>
            <h1
              id="view-study-title"
              tabIndex={-1}
              className="serif mt-2 text-[clamp(2rem,4.4vw,3rem)] leading-[1.04] tracking-[-0.02em] outline-none"
            >
              AI Council
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
              Give the council your notes or a topic. Four agents work on the same material — pick a tool on
              the left to read its output.
            </p>
          </header>

          {/* Generator */}
          <section id="generator" className="mt-5 scroll-mt-20">
            <form onSubmit={onSubmit} className="ws-surface p-4 sm:p-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="material" className="text-[15px] font-bold text-[var(--ink)]">
                  Paste your notes or type a topic
                </label>
                <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[var(--muted)]">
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
                className="ws-field w-full resize-y p-4 text-[15px] leading-relaxed"
              />

              <ContextPicker value={context} onChange={setContext} disabled={loading} />

              <p className="ws-label mb-2 mt-4 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden />
                One-click demos — each builds a full study pack
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={loading}
                    onClick={() => void runStudy(preset.text)}
                    className="ws-btn ws-btn-secondary min-h-9 px-3 py-1.5 text-xs font-semibold"
                  >
                    {preset.label}
                    <ArrowRight className="h-3 w-3" aria-hidden />
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading || material.trim().length < 3}
                className="ws-btn ws-btn-primary mt-5 min-h-12 w-full px-5 py-3 text-sm"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden />
                )}
                {loading ? "The council is meeting…" : "Generate study pack"}
                {!loading && <ArrowRight className="h-4 w-4" aria-hidden />}
              </button>
            </form>
          </section>

          <HistoryDrawer
            sessions={sessions}
            onOpen={(session) => {
              openSession(session);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onClear={() => setConfirmClearAll(true)}
          />

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-xl border border-[var(--bad)]/25 bg-[var(--bad-wash)] p-4 text-sm text-[var(--bad)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p className="leading-relaxed">{error}</p>
            </div>
          )}

          {loading && <CouncilStatus council={council} />}

          {/* Council workspace: agent pill selector + output */}
          <section className="mt-7 space-y-4" aria-label="AI Council workspace">
            <div className="ws-surface p-1.5 sm:p-2">
              <p className="ws-label px-2.5 pb-1.5 pt-1">Agents</p>
              <div
                role="tablist"
                aria-label="Council agents"
                className="no-scrollbar flex gap-1 overflow-x-auto"
              >
                {AGENTS.map((meta) => {
                  const Icon = meta.icon;
                  const active = agent === meta.id;
                  const result = pack ? pack[meta.id] : null;
                  const member = council[meta.id];
                  const status: "ready" | "failed" | "working" | "idle" =
                    member.state === "working" && (loading || retrying === meta.id)
                      ? "working"
                      : result
                        ? result.ok
                          ? "ready"
                          : "failed"
                        : "idle";
                  const statusLabel = {
                    ready: "Ready",
                    failed: "Failed",
                    working: "Working",
                    idle: "Not built yet",
                  }[status];
                  const dotClass = {
                    ready: "bg-[var(--good)]",
                    failed: "bg-[var(--bad)]",
                    working: "bg-[var(--accent)] animate-pulse",
                    idle: "bg-[var(--line-strong)]",
                  }[status];
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls={`agent-panel-${meta.id}`}
                      onClick={() => setAgent(meta.id)}
                      className={`relative flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-[13px] ${
                        active ? "text-[var(--ivory)]" : "text-[var(--ink)] hover:bg-[var(--accent-wash)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="agent-pill-active"
                          className="absolute inset-0 rounded-full bg-[var(--ink)]"
                          transition={{ type: "spring", stiffness: 500, damping: 38, mass: 0.7 }}
                          style={{ zIndex: -1 }}
                        />
                      )}
                      <span
                        className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${meta.solid}`}
                      >
                        <Icon className="h-3 w-3" aria-hidden />
                      </span>
                      <span className="relative whitespace-nowrap">{meta.label}</span>
                      <span
                        className={`relative h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
                        title={statusLabel}
                      >
                        <span className="sr-only">Status: {statusLabel}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="px-2.5 pb-1 pt-1.5 text-[11px] text-[var(--muted)]">
                {(() => {
                  const meta = getAgent(agent);
                  return `${meta.label} — ${meta.description}`;
                })()}
              </p>
            </div>

            <div className="min-w-0">
              {(() => {
                const meta = getAgent(agent);
                const Icon = meta.icon;
                return (
                  <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white ${meta.solid}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <div>
                        <p className="ws-label">Agent tool</p>
                        <h2 className="text-lg font-bold leading-tight">{meta.label}</h2>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">{meta.description}</p>
                      </div>
                    </div>
                    {pack && (
                      <button
                        type="button"
                        onClick={() => downloadPackMarkdown(pack, topic || packMaterial)}
                        className="ws-btn ws-btn-secondary min-h-9 px-3.5 py-1.5 text-xs"
                      >
                        Export Markdown
                      </button>
                    )}
                  </div>
                );
              })()}

              {AGENTS.map((meta) => {
                const EmptyIcon = meta.icon;
                return (
                  <div
                    key={`${packId}-${meta.id}`}
                    id={`agent-panel-${meta.id}`}
                    role="tabpanel"
                    hidden={meta.id !== agent}
                    className="panel-enter"
                  >
                    {pack ? (
                      <div className={`ws-surface border-l-2 p-4 sm:p-6 ${meta.stripe}`}>
                        <AgentPanel
                          id={meta.id}
                          pack={pack}
                          adaptive={adaptive}
                          retrying={retrying}
                          onRetry={(id) => void retryAgent(id)}
                        />
                      </div>
                    ) : (
                      <div className="ws-surface flex flex-col items-center justify-center rounded-xl border-dashed px-6 py-12 text-center">
                        <span
                          className={`flex h-11 w-11 items-center justify-center rounded-lg text-white ${meta.solid}`}
                        >
                          <EmptyIcon className="h-5 w-5" aria-hidden />
                        </span>
                        <p className="serif mt-3 text-2xl">{meta.label} is ready</p>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--muted)]">
                          {meta.description} Paste your notes or a topic above and generate a study pack to use
                          this agent.
                        </p>
                        <button
                          type="button"
                          onClick={focusGenerator}
                          className="ws-btn ws-btn-primary mt-5 min-h-10 px-4 py-2 text-sm"
                        >
                          <Sparkles className="h-4 w-4" aria-hidden />
                          {error ? "Try generating again" : "Generate a study pack"}
                        </button>
                        {meta.id === "tutor" && (
                          <p className="mt-3 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
                            When a pack exists, you can answer each step and get your reasoning diagnosed.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* REASONING DIAGNOSIS */}
        <div hidden={view !== "diagnosis"} className="view-enter">
          <DiagnosisWorkspace
            studyContext={studyContextText}
            defaultQuestion={topic}
            progress={progress}
            onOpenAgent={openAgent}
          />
        </div>

        {/* MIND MAPS */}
        <div hidden={view !== "mindmap"} className="view-enter">
          <MindMapWorkspace
            pack={pack}
            packMaterial={packMaterial}
            topic={topic}
            onOpenCouncil={() => goTo("study")}
          />
        </div>

        {/* PROGRESS */}
        <div hidden={view !== "progress"} className="view-enter">
          <header className="ws-rise border-b border-[var(--line)] pb-6">
            <p className="ws-label">Study record</p>
            <h1
              id="view-progress-title"
              tabIndex={-1}
              className="serif mt-2 text-[clamp(2rem,4.4vw,3rem)] leading-[1.04] tracking-[-0.02em] outline-none"
            >
              Progress
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
              What the council has noticed about your thinking, saved in this browser only.
            </p>
          </header>
          <div className="mt-5">
            <ProgressPanel progress={progress} onReset={resetProgress} />
          </div>
        </div>

        {/* WELL-BEING */}
        <div hidden={view !== "wellbeing"} className="view-enter">
          <header className="ws-rise border-b border-[var(--line)] pb-6">
            <p className="ws-label">Study record</p>
            <h1
              id="view-wellbeing-title"
              tabIndex={-1}
              className="serif mt-2 text-[clamp(2rem,4.4vw,3rem)] leading-[1.04] tracking-[-0.02em] outline-none"
            >
              Well-being &amp; study pacing
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
              Optional check-ins, private reflections, sustainable study sessions, and Survival Mode.
            </p>
          </header>
          <div className="mt-5">
            <StudentWellbeingSystem />
          </div>
        </div>

        {/* HOW IT WORKS */}
        <div hidden={view !== "how"} className="view-enter">
          <header className="ws-rise border-b border-[var(--line)] pb-6">
            <p className="ws-label">Study record</p>
            <h1
              id="view-how-title"
              tabIndex={-1}
              className="serif mt-2 text-[clamp(2rem,4.4vw,3rem)] leading-[1.04] tracking-[-0.02em] outline-none"
            >
              How it works
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
              Four specialists build the pack. One diagnosis loop checks how you think.
            </p>
          </header>

          <section className="pt-7">
            <div className="mb-5">
              <p className="ws-label">Why it works</p>
              <h2 className="serif mt-1 text-3xl leading-tight">Three ways to actually learn it</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
                Reading notes again feels productive — it isn&apos;t. Active recall is.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <article key={f.title} className="ws-surface rounded-xl p-5 sm:p-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent-wash)] text-[var(--accent-ink)]">
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <h3 className="mt-4 text-lg font-bold">{f.title}</h3>
                    <ul className="mt-3 space-y-2">
                      {f.items.map((item) => (
                        <li key={item} className="flex gap-2 text-sm leading-relaxed text-[var(--ink)]">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--good)]" aria-hidden />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="pt-10">
            <div className="mb-5">
              <p className="ws-label">The council</p>
              <h2 className="serif mt-1 text-3xl leading-tight">Four specialists. One study pack.</h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
                Each agent has a single job — and they all run at the same time.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <BentoAgent agent={BENTO_AGENTS[0]} />

              <div className="overflow-hidden rounded-xl bg-[var(--ink)] text-[var(--ivory)] md:col-span-2 md:row-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
                  <div className="flex items-center gap-1.5" aria-hidden>
                    <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                    <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
                  </div>
                  <p className="flex items-center gap-1.5 font-mono text-xs text-slate-300">
                    <Terminal className="h-3.5 w-3.5" aria-hidden />
                    council.log
                  </p>
                  <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--ink)]">
                    Demo — sample log
                  </span>
                </div>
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

              <div className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--accent-wash)] p-5">
                <Zap className="h-5 w-5 text-[var(--accent-ink)]" aria-hidden />
                <div>
                  <p className="mt-6 text-lg font-bold leading-tight">
                    Runs on free models — $0 to operate
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">
                    Via OpenRouter, with automatic fallbacks.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </WorkspaceShell>

      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Scroll to top"
          className="ws-btn ws-btn-primary ws-pop no-print fixed bottom-5 right-5 z-40 min-h-10 rounded-full px-4 py-2 text-xs shadow-lg"
        >
          ↑ Top
        </button>
      )}

      {confirmClearAll && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-sessions-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmClearAll(false);
          }}
        >
          <div className="w-full max-w-sm rounded-xl border border-[var(--line)] bg-[var(--paper)] p-6 shadow-2xl">
            <h3 id="clear-sessions-title" className="serif text-2xl leading-tight">
              Clear all past sessions?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              This removes all saved study packs from this browser. Your well-being data is not affected.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmClearAll(false)}
                className="ws-btn ws-btn-secondary min-h-10 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setSessions([]);
                  setConfirmClearAll(false);
                }}
                className="ws-btn min-h-10 border border-[var(--bad)] bg-[var(--bad)] px-4 py-2 text-sm text-white hover:bg-[#8a2726]"
              >
                Clear all
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

