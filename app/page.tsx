"use client";

import { MisconceptionReport, type DiagnosisBreakdown } from "../components/MisconceptionReport";
import { MindMap } from "../components/MindMap";
import { FormEvent, useEffect, useRef, useState } from "react";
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
} from "./api/study/route";
import { ContextPicker, toRequestContext, useStoredContext } from "@/components/ContextPicker";

const font = Space_Grotesk({ subsets: ["latin"], display: "swap" });

const MAX_INPUT_CHARS = 12_000;

const RAINBOW =
  "linear-gradient(90deg,#ff2d75,#ff9d00,#ffe600,#2bff88,#00e5ff,#7c3aed,#ff2d75)";
const DOT_GRID = {
  backgroundImage: "radial-gradient(rgba(76,29,149,0.16) 1px, transparent 1px)",
  backgroundSize: "22px 22px",
};

const GLASS = "border border-black/10 bg-white/60 backdrop-blur-md ring-1 ring-white/60";
const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";

const AGENTS = [
  { id: "summary", label: "Summarizer", icon: BookOpen },
  { id: "tutor", label: "Socratic Tutor", icon: MessageCircleQuestion },
  { id: "quiz", label: "Quiz Master", icon: ListChecks },
  { id: "analogy", label: "Analogy", icon: Lightbulb },
] as const;

type AgentId = (typeof AGENTS)[number]["id"];

// Full class strings so Tailwind can see them.
const STRIPE: Record<AgentId, string> = {
  summary: "border-l-violet-600",
  tutor: "border-l-fuchsia-500",
  quiz: "border-l-cyan-400",
  analogy: "border-l-amber-400",
};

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
const MAX_SESSIONS = 8;
const MAX_MISCONCEPTIONS = 30;

const LEVELS: Difficulty[] = ["easy", "medium", "hard"];
const LEVEL_LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const NEXT_LABEL: Record<NextDifficulty, string> = {
  easier: "Next question: easier ↓",
  same: "Next question: same level →",
  harder: "Next question: harder ↑",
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
}

/** Everything the quiz and tutor views need from the page, passed down as one object. */
interface Adaptive {
  topic: string;
  diagnose: (input: DiagnoseInput) => Promise<DiagnoseResponse>;
  recordQuiz: (correct: boolean) => void;
  recordFollowUp: (label: string | null, correct: boolean) => void;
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
    dim: "border-black/10 opacity-60",
    idle: "border-black/10 hover:-translate-y-0.5 hover:border-violet-600 hover:bg-violet-50 hover:shadow-lg",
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
    <div className="mt-4 rounded-2xl border border-l-4 border-black/10 border-l-violet-600 bg-white p-4 shadow-lg">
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

function DiagnosisCard({
  state,
  adaptive,
  onExplain,
}: {
  state: DiagState;
  adaptive: Adaptive;
  /** Quiz flow only: lets a student who guessed write out their reasoning. */
  onExplain?: (text: string) => void;
}) {
  const [explanation, setExplanation] = useState("");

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
    <div className="mt-4 rounded-2xl border border-l-4 border-black/10 border-l-fuchsia-500 bg-white/80 p-4 shadow-lg">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.cls}`}>{badge.text}</span>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          {NEXT_LABEL[d.nextDifficulty]}
        </span>
      </div>
      <p className="mt-3 leading-relaxed text-slate-800">{d.reasoningExplanation}</p>

      {d.diagnosisStatus === "insufficient_evidence" &&
        (onExplain ? (
          <div className="mt-3">
            <label className="mb-1 block text-sm font-semibold" htmlFor={`explain-${state.result.diagnosis.reasoningExplanation.length}`}>
              Why did you pick that?
            </label>
            <textarea
              id={`explain-${state.result.diagnosis.reasoningExplanation.length}`}
              value={explanation}
              onChange={(e: { target: { value: string } }) => setExplanation(e.target.value)}
              rows={2}
              placeholder="e.g. I thought … because …"
              className={`w-full rounded-xl border border-black/10 bg-slate-50 p-3 text-sm outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-200 ${FOCUS}`}
            />
            <button
              type="button"
              disabled={!explanation.trim()}
              onClick={() => onExplain(explanation.trim())}
              className={`group mt-2 flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-violet-900 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
            >
              Check my explanation
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        ) : (
          <p className="mt-3 text-sm font-medium text-amber-900">
            Add more detail in the box above — say what you think happens and why — then check again.
          </p>
        ))}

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

  const [breakdown, setBreakdown] = useState<DiagnosisBreakdown | null>(null);
  const [followUpPrompt, setFollowUpPrompt] = useState<string | null>(null);

  async function handleCheckReasoning() {
    const activeQuestion = followUpPrompt || item.question;
    const trimmed = text.trim();
    if (!trimmed) return;

    void run({
      question: activeQuestion,
      studentAnswer: trimmed,
      correctAnswer: "",
      source: "tutor",
      countMiss: true,
    });

    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: activeQuestion,
          answer: trimmed,
        }),
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setBreakdown(json.data);
      }
    } catch {
      // DiagnosisCard still handles primary feedback if this request fails
    }
  }
  
return (
    <li className="rounded-2xl border border-l-4 border-black/10 border-l-fuchsia-500 bg-white p-4 shadow-lg">
      <p className="mb-1 inline-block rounded-full bg-fuchsia-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-fuchsia-800">
        Step {index + 1}
      </p>
      <p className="mt-1 font-semibold leading-relaxed">{followUpPrompt || item.question}</p>
      <textarea
        aria-label={`Your answer to step ${index + 1}`}
        value={text}
        onChange={(e: { target: { value: string } }) => setText(e.target.value)}
        placeholder="Try it yourself first — explain your thinking, then check it 👀"
        rows={3}
        className={`mt-3 w-full rounded-xl border border-black/10 bg-slate-50 p-3 text-sm outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-200 ${FOCUS}`}
      />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void handleCheckReasoning()}
          className={`group flex items-center gap-2 rounded-xl bg-black px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-violet-900 hover:shadow-xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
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

      <DiagnosisCard state={diag} adaptive={adaptive} />

      {breakdown && (
        <div className="mt-4">
          <MisconceptionReport
            diagnosis={breakdown}
            onTryFollowUp={(q) => {
              setFollowUpPrompt(q);
              setBreakdown(null);
              setText("");
            }}
          />
        </div>
      )}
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
  const locked = chosen !== undefined;
  const wrong = locked && chosen !== q.correctIndex;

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
      });
    }
  }

  function explain(text: string) {
    if (chosen === undefined) return;
    void run({
      question: `${q.question}\nThe student picked: ${q.options[chosen]}`,
      studentAnswer: text,
      correctAnswer: q.options[q.correctIndex],
      source: "tutor",
      countMiss: false,
    });
  }

  return (
    <fieldset className="rounded-2xl border border-l-4 border-black/10 border-l-cyan-400 bg-white p-4 shadow-lg">
      <legend className="px-1 font-semibold">
        {index + 1}. {q.question}
      </legend>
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
      {wrong && <DiagnosisCard state={diag} adaptive={adaptive} onExplain={explain} />}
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

function AgentPanel({ id, pack, adaptive }: { id: AgentId; pack: StudyPack; adaptive: Adaptive }) {
  const result = pack[id];

  if (!result.ok) {
    return (
      <div role="alert" className="flex gap-3 rounded-2xl bg-rose-50 p-4 text-rose-900">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <p>This agent could not finish — {result.error.replace(/\.$/, "")}. Generate again to retry.</p>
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
      <p className="mt-6 border-t border-black/10 pt-3 text-xs text-slate-600">
        Answered by {result.model} — AI can be wrong, so check important facts against your notes.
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

  return (
    <section aria-labelledby="progress-title" className={`${GLASS} overflow-hidden rounded-3xl shadow-2xl`}>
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
              className={`flex items-center gap-1.5 rounded-xl border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold shadow transition hover:-translate-y-0.5 hover:shadow-lg disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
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
            label="Mastery after follow-up"
            value={pct(improved.length, total)}
            detail={`${improved.length}/${total} misconceptions cleared`}
          />
        </div>

        {empty ? (
          <p className="mt-6 rounded-2xl bg-violet-50 p-4 text-sm text-violet-950">
            Nothing tracked yet — get a quiz question wrong (or explain your reasoning in the Socratic
            Tutor tab) and the council will start mapping what to work on. Saved in this browser only.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-l-4 border-black/10 border-l-rose-500 bg-white p-4 shadow-lg">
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
            <div className="rounded-2xl border border-l-4 border-black/10 border-l-emerald-500 bg-white p-4 shadow-lg">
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
        <div id="past-sessions" className="border-t border-black/10 p-4">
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
                      className="group flex flex-wrap items-center justify-between gap-3 rounded-xl border border-black/10 bg-white p-3 shadow transition hover:-translate-y-0.5 hover:shadow-lg"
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
                        className={`flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-900 ${FOCUS}`}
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
  { icon: BookOpen, name: "Summarizer", model: "gemma-4-31b-it", text: "Extracts the key concepts into a 5-bullet study summary.", color: "border-l-violet-600" },
  { icon: MessageCircleQuestion, name: "Socratic Tutor", model: "nemotron-3-ultra", text: "Three step-by-step questions — hints stay hidden until you ask.", color: "border-l-fuchsia-500" },
  { icon: ListChecks, name: "Quiz Master", model: "gemma-4-26b-a4b", text: "Three multiple-choice questions with explanations.", color: "border-l-cyan-400" },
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

const TIERS = [
  {
    name: "Free",
    price: "$0",
    note: "What you get today",
    features: ["Full 4-agent study pack", "Interactive quiz", "No account needed"],
    cta: "Try it free",
    live: true,
    highlight: false,
  },
  {
    name: "Student Pro",
    price: "$6",
    note: "per month — concept",
    features: ["Save and revisit study packs", "Longer notes and more packs", "Priority models"],
    cta: "Coming soon",
    live: false,
    highlight: true,
  },
  {
    name: "Council Team",
    price: "$19",
    note: "per month — concept",
    features: ["Shared study packs for a class", "Teacher dashboard", "Custom agent prompts"],
    cta: "Coming soon",
    live: false,
    highlight: false,
  },
];

export default function Home() {
  const [material, setMaterial] = useState("");
  // The notes the current pack was built from. Diagnoses use these, even if the textarea is edited.
  const [packMaterial, setPackMaterial] = useState("");
  const [topic, setTopic] = useState("");
  const [pack, setPack] = useState<StudyPack | null>(null);
  const [packId, setPackId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<AgentId>("summary");
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [hydrated, setHydrated] = useState(false);
  // What the student is studying (IB subject, SL/HL, topic). Sent with every request so the council can tailor itself.
  const [context, setContext] = useStoredContext();
  // The context the CURRENT pack was made with, so follow-up diagnoses use the same one.
  const [packContext, setPackContext] = useState<LearningContext | undefined>(undefined);
  const seen = useRef(new Set<string>());

  // localStorage only exists in the browser, so load it after the first render.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setProgress(loadProgress());
      setSessions(loadSessions());
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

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
    setMaterial(text);
    setLoading(true);
    setError("");
    setPack(null);

    try {
      const response = await fetch("/api/study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "study", material: text, context: requestContext }),
      });
      const data: unknown = await response.json().catch(() => null);
      if (!response.ok || !data) {
        throw new Error(
          isRecord(data) && typeof data.error === "string"
            ? data.error
            : "The server did not respond properly. Try again.",
        );
      }
      if (!isStudyPack(data)) throw new Error("The server sent an unexpected response. Try again.");

      // The student's own topic text stays the same between runs, so progress is not split by the AI's changing title.
      const title = data.topicLabel ?? (data.summary.ok ? data.summary.data.title : trimmed.slice(0, 60));
      seen.current.clear();
      setPack(data);
      setPackMaterial(text);
      setPackContext(requestContext);
      setTopic(title);
      setPackId((n) => n + 1);
      setTab("summary");
      setSessions((prev) =>
        [{ id: makeId(), createdAt: Date.now(), material: text, topic: title, pack: data }, ...prev].slice(
          0,
          MAX_SESSIONS,
        ),
      );
    } catch (err) {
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
    setTab("summary");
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

  function applyDiagnosis(d: Diagnosis, input: DiagnoseInput) {
    // Resubmitting the exact same answer must not count twice.
    const dedupe = `${input.question}||${input.studentAnswer}`;
    if (seen.current.has(dedupe)) return;
    seen.current.add(dedupe);

    const label = d.misconceptionLabel;
    const now = Date.now();

    setProgress((p) => {
      const level = shiftLevel(p.level, d.nextDifficulty);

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
        return { ...p, level, misconceptions, streakMisses: input.countMiss ? p.streakMisses + 1 : p.streakMisses };
      }
      if (d.diagnosisStatus === "correct") return { ...p, level, streakMisses: 0 };
      return { ...p, level };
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

  const adaptive: Adaptive = { topic, diagnose, recordQuiz, recordFollowUp };

  function resetProgress() {
    seen.current.clear();
    setProgress(EMPTY_PROGRESS);
  }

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
      <header className="sticky top-3 z-20 mx-auto mt-3 max-w-5xl px-4">
        <nav
          aria-label="Main"
          className={`${GLASS} flex items-center justify-between rounded-2xl px-4 py-2.5 shadow-xl`}
        >
          <a href="#top" className={`flex items-center gap-2 font-bold ${FOCUS}`}>
            <span className="rounded-lg bg-black p-1.5 text-white">
              <GraduationCap className="h-4 w-4" />
            </span>
            TraceLearn
          </a>
          <div className="hidden items-center gap-6 text-sm font-medium text-slate-700 sm:flex">
            <a href="#features" className={`hover:text-violet-700 ${FOCUS}`}>Features</a>
            <a href="#council" className={`hover:text-violet-700 ${FOCUS}`}>The council</a>
            <a href="#progress" className={`hover:text-violet-700 ${FOCUS}`}>Progress</a>
            <a href="#pricing" className={`hover:text-violet-700 ${FOCUS}`}>Pricing</a>
          </div>
          <a
            href="#generator"
            className={`group flex items-center gap-1.5 rounded-xl bg-black px-4 py-2 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl ${FOCUS}`}
          >
            Start <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </a>
        </nav>
      </header>

      <main id="top" className="mx-auto max-w-5xl px-4 pb-10">
        {/* Hero */}
        <section className="pb-12 pt-16 text-center sm:pt-24">
          <span className="inline-flex items-center gap-2 rounded-full bg-fuchsia-100 px-4 py-1.5 text-sm font-semibold text-fuchsia-900 shadow-lg">
            <Sparkles className="h-4 w-4" /> 🏆 Built for Ryze Hacks 2026 — AI in Education
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            It&apos;s not cramming harder —{" "}
            <span className="bg-gradient-to-r from-violet-700 via-fuchsia-500 to-cyan-400 bg-clip-text text-transparent">
              it&apos;s studying smarter.
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-slate-700">
            Paste your notes — or just a topic. Four AI agents team up to summarize, quiz, question,
            and explain it. One click, zero fluff ⚡
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <a
              href="#generator"
              className={`group flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-800 to-fuchsia-600 px-6 py-3 font-semibold text-white shadow-2xl transition hover:-translate-y-0.5 ${FOCUS}`}
            >
              Build my study pack
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </a>
            <a
              href="#council"
              className={`rounded-2xl border border-black/10 bg-white px-6 py-3 font-semibold shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl ${FOCUS}`}
            >
              Meet the council
            </a>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-2 text-xs font-semibold">
            <span className="rounded-full bg-violet-100 px-3 py-1 text-violet-900">4 agents</span>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-900">Free models</span>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">No sign-up</span>
            <span className="rounded-full bg-cyan-100 px-3 py-1 text-cyan-900">1 click</span>
          </div>
        </section>

        {/* Generator */}
        <section id="generator" className="scroll-mt-24">
          <form onSubmit={onSubmit} className={`${GLASS} overflow-hidden rounded-3xl shadow-2xl`}>
            <div aria-hidden className="h-1.5" style={{ backgroundImage: RAINBOW }} />
            <div className="p-6">
              <label htmlFor="material" className="mb-2 block font-bold">
                Paste your notes or type a topic
              </label>
              <textarea
                id="material"
                value={material}
                onChange={(e: { target: { value: string } }) => setMaterial(e.target.value)}
                maxLength={MAX_INPUT_CHARS}
                rows={6}
                placeholder="e.g. Newton's third law — or a page of your biology notes"
                className={`w-full resize-y rounded-2xl border border-black/10 bg-white p-4 text-sm shadow-inner outline-none focus:border-violet-600 focus:ring-2 focus:ring-violet-200 ${FOCUS}`}
              />
              <p className="mt-1 text-right text-xs text-slate-600">
                {material.length} / {MAX_INPUT_CHARS}
              </p>

              <ContextPicker value={context} onChange={setContext} disabled={loading} />

              <p className="mb-2 mt-4 text-xs font-bold uppercase tracking-wide text-slate-600">
                ⚡ One-click demos — each builds a full study pack
              </p>
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={loading}
                    onClick={() => void runStudy(preset.text)}
                    className={`group flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1.5 text-xs font-semibold text-violet-900 transition hover:-translate-y-0.5 hover:bg-violet-200 hover:shadow-lg disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
                  >
                    {preset.label}
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={loading || material.trim().length < 3}
                className={`group mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-black py-3.5 font-bold text-white shadow-xl transition hover:-translate-y-0.5 hover:bg-violet-900 hover:shadow-2xl disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}
              >
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
                {loading ? "The council is meeting…" : "Generate Study Pack"}
                {!loading && <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />}
              </button>
            </div>
          </form>

          <HistoryDrawer sessions={sessions} onOpen={openSession} onClear={() => setSessions([])} />

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-2xl border border-l-4 border-rose-200 border-l-rose-500 bg-rose-50 p-4 text-sm text-rose-900 shadow-lg"
            >
              {error}
            </p>
          )}

          {loading && (
            <p role="status" className="mt-5 flex items-center justify-center gap-2 text-sm font-medium text-slate-700">
              <Loader2 className="h-4 w-4 animate-spin text-violet-700" />
              4 agents working in parallel — free models can take up to a minute.
            </p>
          )}

          {pack && (
            <div id="results" className="mt-8 scroll-mt-24">
              <p className="mb-3 rounded-2xl bg-violet-50 p-3 text-sm text-violet-950">
                💡 Try the loop: get a Quiz Master question wrong — or explain your thinking in the Socratic
                Tutor tab — and the council will diagnose the misconception and give you a follow-up.
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {AGENTS.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={tab === id}
                    onClick={() => setTab(id)}
                    className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-semibold transition duration-200 hover:-translate-y-0.5 ${FOCUS} ${
                      tab === id
                        ? "bg-black text-white shadow-xl"
                        : `${GLASS} text-slate-800 shadow-lg hover:shadow-xl`
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                    {!pack[id].ok && <AlertCircle aria-label="Failed" className="h-4 w-4 text-rose-400" />}
                  </button>
                ))}
              </div>

              {/* All panels stay mounted so quiz and tutor answers survive tab switches. */}
              {AGENTS.map(({ id }) => (
                <div
                  key={`${packId}-${id}`}
                  hidden={tab !== id}
                  className={`${GLASS} mt-3 rounded-3xl border-l-4 p-6 shadow-2xl ${STRIPE[id]}`}
                >
                  <AgentPanel id={id} pack={pack} adaptive={adaptive} />
                </div>
              ))}
            </div>
          )}

          <div id="progress" className="mt-10 scroll-mt-24">
            <ProgressPanel progress={progress} onReset={resetProgress} />
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-24 pt-28">
          <SectionTitle
            badge="Why it works"
            title="Three ways to actually learn it"
            sub="Reading notes again feels productive — it isn't. Active recall is."
          />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article
                key={f.title}
                className={`rounded-3xl border border-l-4 border-black/10 bg-white p-6 shadow-lg transition duration-200 hover:-translate-y-0.5 hover:shadow-2xl ${f.stripe}`}
              >
                <p className="text-3xl" aria-hidden>{f.emoji}</p>
                <h3 className="mt-3 text-lg font-bold">{f.title}</h3>
                <Bullets items={f.items} />
              </article>
            ))}
          </div>
        </section>

        {/* Bento */}
        <section id="council" className="scroll-mt-24 pt-28">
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

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-24 pt-28">
          <SectionTitle
            badge="Pricing"
            title="Free today — fancier tomorrow"
            sub="Concept tiers for illustration. TraceLearn is free during the hackathon and there's no checkout."
          />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {TIERS.map((tier) => (
              <article
                key={tier.name}
                className={`relative rounded-3xl p-6 transition duration-200 hover:-translate-y-0.5 ${
                  tier.highlight
                    ? "bg-black text-white shadow-2xl"
                    : "border border-black/10 bg-white shadow-lg hover:shadow-2xl"
                }`}
              >
                {tier.highlight && (
                  <span className="absolute -top-3 left-6 rounded-full bg-gradient-to-r from-fuchsia-500 to-amber-300 px-3 py-1 text-xs font-bold text-black">
                    ✨ Most popular (concept)
                  </span>
                )}
                <h3 className="text-lg font-bold">{tier.name}</h3>
                <p className="mt-3 text-4xl font-bold tracking-tight">{tier.price}</p>
                <p className={`text-sm ${tier.highlight ? "text-slate-300" : "text-slate-600"}`}>{tier.note}</p>
                <ul className="mt-5 space-y-2">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex gap-2 text-sm">
                      <Check className={`mt-0.5 h-4 w-4 shrink-0 ${tier.highlight ? "text-emerald-300" : "text-emerald-600"}`} />
                      {feature}
                    </li>
                  ))}
                </ul>
                {tier.live ? (
                  <a
                    href="#generator"
                    className={`group mt-6 flex items-center justify-center gap-2 rounded-2xl bg-black py-3 font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl ${FOCUS}`}
                  >
                    {tier.cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="mt-6 w-full cursor-not-allowed rounded-2xl bg-slate-200 py-3 font-semibold text-slate-600"
                  >
                    {tier.cta}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="mt-10 border-t border-black/10 bg-white/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-slate-700 sm:flex-row">
          <p className="flex items-center gap-2 font-semibold text-black">
            <GraduationCap className="h-4 w-4" /> TraceLearn
            <span className="font-normal text-slate-600">— a Ryze Hacks 2026 project 💜</span>
          </p>
          <div className="flex gap-5">
            <a href="#" className={`hover:text-violet-700 ${FOCUS}`}>Terms (placeholder)</a>
            <a href="#" className={`hover:text-violet-700 ${FOCUS}`}>Privacy (placeholder)</a>
          </div>
        </div>
        <p className="pb-6 text-center text-xs text-slate-600">
          Notes you paste are sent to third-party AI models via OpenRouter. AI can make mistakes.
        </p>
      </footer>
    </div>
  );
}

function BentoAgent({ agent }: { agent: (typeof BENTO_AGENTS)[number] }) {
  const Icon = agent.icon;
  return (
    <article
      className={`${GLASS} rounded-3xl border-l-4 p-6 shadow-xl transition duration-200 hover:-translate-y-0.5 hover:shadow-2xl ${agent.color}`}
    >
      <div className="flex items-center justify-between">
        <span className="rounded-xl bg-black p-2 text-white">
          <Icon className="h-5 w-5" />
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
          {agent.model}
        </span>
      </div>
      <h3 className="mt-4 text-lg font-bold">{agent.name}</h3>
      <p className="mt-1 text-sm text-slate-700">{agent.text}</p>
    </article>
  );
}
