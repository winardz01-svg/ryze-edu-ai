"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flag,
  Loader2,
  MessageCircleQuestion,
  Quote,
  Send,
  Sparkles,
  Target,
} from "lucide-react";
import {
  MisconceptionReport,
  type DiagnosisBreakdown,
} from "@/components/MisconceptionReport";
import type { AgentId } from "@/components/agentMeta";

interface TrackedMisconception {
  key: string;
  label: string;
  topic: string;
  count: number;
  resolved: boolean;
  lastSeen: number;
}

interface DiagnosisProgress {
  quizAttempts: number;
  quizCorrect: number;
  followUps: number;
  followUpCorrect: number;
  rethinks: number;
  rethinksSolved: number;
  misconceptions: TrackedMisconception[];
}

function pct(part: number, whole: number): number | null {
  return whole === 0 ? null : Math.round((part / whole) * 100);
}

function isBreakdown(value: unknown): value is DiagnosisBreakdown {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.understands) &&
    Array.isArray(v.misunderstands) &&
    Array.isArray(v.evidence) &&
    typeof v.underlyingMisconception === "string"
  );
}

export function DiagnosisWorkspace({
  studyContext,
  defaultQuestion,
  progress,
  onOpenAgent,
}: {
  /** Subject, level and topic summary sent with the diagnosis request. */
  studyContext: string;
  /** The current pack's topic, used as the default question. */
  defaultQuestion: string;
  progress: DiagnosisProgress;
  onOpenAgent: (agent: AgentId) => void;
}) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ data: DiagnosisBreakdown; model: string } | null>(null);

  const open = progress.misconceptions.filter((m) => !m.resolved).sort((a, b) => b.count - a.count);
  const cleared = progress.misconceptions.filter((m) => m.resolved);
  const quizAccuracy = pct(progress.quizCorrect, progress.quizAttempts);
  const rethinksSolved = pct(progress.rethinksSolved, progress.rethinks);

  async function runDiagnosis() {
    const trimmed = answer.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: question.trim() || defaultQuestion || "Concept check",
          answer: trimmed,
          context: studyContext,
        }),
      });
      const data: unknown = await response.json().catch(() => null);
      const record = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
      if (!response.ok || !record || record.ok !== true) {
        throw new Error(
          record && typeof record.error === "string"
            ? record.error
            : "The diagnosis service did not respond. Try again.",
        );
      }
      if (!isBreakdown(record.data)) {
        throw new Error("The server sent an unexpected diagnosis. Try again.");
      }
      setResult({ data: record.data, model: typeof record.model === "string" ? record.model : "AI" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Diagnosis failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await runDiagnosis();
  }

  return (
    <div className="space-y-7">
      <header className="ws-rise border-b border-[var(--line)] pb-6">
        <p className="ws-label">Learning analysis</p>
        <h1
          id="view-diagnosis-title"
          tabIndex={-1}
          className="serif mt-2 text-[clamp(2rem,4.4vw,3rem)] leading-[1.04] tracking-[-0.02em] outline-none"
        >
          Reasoning Diagnosis
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
          Explain an answer in your own words. The diagnosis separates what you already understand from what
          is off, names the likely misconception, and gives you a next step.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        {/* Input */}
        <section
          className="ws-surface ws-pop flex flex-col p-5 sm:p-6"
          style={{ "--pop-index": 0 } as CSSProperties}
          aria-labelledby="diagnosis-input-title"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--ink)] text-[var(--ivory)]">
              <Activity className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="ws-label">Step 1</p>
              <h2 id="diagnosis-input-title" className="text-base font-bold leading-tight">
                Explain your thinking
              </h2>
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-5 flex flex-1 flex-col gap-4">
            <div>
              <label htmlFor="diag-question" className="ws-label mb-1.5 block">
                Question or prompt (optional)
              </label>
              <input
                id="diag-question"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={defaultQuestion || "e.g. Why do heavy and light objects fall at the same rate?"}
                className="ws-field min-h-11 w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="flex flex-1 flex-col">
              <label htmlFor="diag-answer" className="ws-label mb-1.5 block">
                Your explanation
              </label>
              <textarea
                id="diag-answer"
                required
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={6}
                placeholder="Write what you think happens and why. The more you explain, the clearer the diagnosis."
                className="ws-field min-h-[150px] w-full flex-1 resize-y px-3.5 py-3 text-sm leading-relaxed"
              />
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">
                Say what you think happens and why. A one-word answer gives too little to diagnose.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-[var(--bad)]/25 bg-[var(--bad-wash)] p-3 text-sm text-[var(--bad)]"
              >
                <p className="flex min-w-0 flex-1 items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  <span className="leading-relaxed">{error}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void runDiagnosis()}
                  disabled={busy || !answer.trim()}
                  className="ws-btn ws-btn-secondary min-h-9 shrink-0 px-3 py-1.5 text-xs !text-[var(--ink)]"
                >
                  Try again
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={busy || !answer.trim()}
                className="ws-btn ws-btn-primary min-h-11 px-5 py-2.5 text-sm"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <Send className="h-4 w-4" aria-hidden />
                )}
                {busy ? "Analysing your reasoning…" : "Diagnose my reasoning"}
              </button>
              {result && !busy && (
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setQuestion("");
                    setAnswer("");
                    setError("");
                  }}
                  className="ws-btn ws-btn-secondary min-h-11 px-4 py-2.5 text-sm"
                >
                  Start a new diagnosis
                </button>
              )}
            </div>
            <p className="text-xs leading-relaxed text-[var(--muted)]">
              {studyContext
                ? `Context sent with your explanation: ${studyContext}`
                : "Tip: add a subject and topic in the AI Council study context so the diagnosis fits your course."}
            </p>
          </form>
        </section>

        {/* Output */}
        <section className="min-w-0" aria-labelledby="diagnosis-result-title">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="ws-label">Step 2</p>
              <h2 id="diagnosis-result-title" className="serif text-2xl leading-tight">
                Diagnosis report
              </h2>
            </div>
          </div>

          {busy ? (
            <div
              role="status"
              aria-live="polite"
              className="ws-surface flex flex-col items-center justify-center gap-3 p-10 text-center"
            >
              <Loader2 className="h-7 w-7 animate-spin text-[var(--accent-ink)]" aria-hidden />
              <p className="text-sm font-semibold">Reading your explanation…</p>
              <p className="max-w-xs text-xs leading-relaxed text-[var(--muted)]">
                Checking what is accurate, what is off, and which idea links them.
              </p>
              <div className="mt-2 grid w-full max-w-sm gap-2" aria-hidden>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="ws-skeleton block h-3 rounded-full"
                    style={{ width: `${90 - i * 18}%`, animationDelay: `${i * 140}ms` }}
                  />
                ))}
              </div>
            </div>
          ) : result ? (
            <div className="ws-rise space-y-4" aria-live="polite">
              <MisconceptionReport diagnosis={result.data} />

              <div className="ws-surface ws-pop p-5" style={{ "--pop-index": 5 } as CSSProperties}>
                <div className="flex items-center gap-2">
                  <Flag className="h-4 w-4 text-[var(--accent-ink)]" aria-hidden />
                  <h3 className="text-sm font-bold uppercase tracking-wide">Suggested next steps</h3>
                </div>
                <ol className="mt-3 space-y-3">
                  <li className="flex gap-3 text-sm leading-relaxed">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-wash)] text-xs font-bold text-[var(--accent-ink)]">
                      1
                    </span>
                    <span>
                      <span className="font-semibold">Fix the core idea. </span>
                      {result.data.underlyingMisconception}
                    </span>
                  </li>
                  {result.data.followUpQuestion ? (
                    <li className="flex gap-3 text-sm leading-relaxed">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-wash)] text-xs font-bold text-[var(--accent-ink)]">
                        2
                      </span>
                      <span>
                        <span className="font-semibold">Answer the follow-up question: </span>
                        {result.data.followUpQuestion}
                      </span>
                    </li>
                  ) : null}
                  <li className="flex gap-3 text-sm leading-relaxed">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-wash)] text-xs font-bold text-[var(--accent-ink)]">
                      {result.data.followUpQuestion ? "3" : "2"}
                    </span>
                    <span>
                      <span className="font-semibold">Re-explain it in your own words. </span>
                      Rewrite your explanation above using the missing links, then diagnose it again.
                    </span>
                  </li>
                </ol>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenAgent("quiz")}
                    className="ws-btn ws-btn-primary min-h-10 px-4 py-2 text-xs"
                  >
                    <Target className="h-3.5 w-3.5" aria-hidden />
                    Practise in Quiz Master
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAgent("tutor")}
                    className="ws-btn ws-btn-secondary min-h-10 px-4 py-2 text-xs"
                  >
                    <MessageCircleQuestion className="h-3.5 w-3.5" aria-hidden />
                    Work through it in Socratic Tutor
                  </button>
                </div>
              </div>

              <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-[var(--muted)]">
                <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>
                  Diagnosed by <span className="font-semibold text-[var(--ink)]">{result.model}</span> — AI can be
                  wrong, so use your own judgment.
                </span>
              </p>
            </div>
          ) : (
            <div className="ws-surface ws-pop flex flex-col items-center justify-center rounded-xl border-dashed p-10 text-center" style={{ "--pop-index": 1 } as CSSProperties}>
              <Activity className="h-6 w-6 text-[var(--accent-ink)]" aria-hidden />
              <p className="mt-3 font-semibold">Your report will appear here</p>
              <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-[var(--muted)]">
                You will get a four-part breakdown: what you understand, what you misunderstand, evidence from
                your explanation, and the underlying misconception.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Tracked misconceptions */}
      <section className="ws-surface ws-pop p-5 sm:p-6" style={{ "--pop-index": 2 } as CSSProperties} aria-labelledby="tracked-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ws-label">From your practice</p>
            <h2 id="tracked-title" className="serif mt-1 text-2xl leading-tight">
              Tracked misconceptions
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-3 py-1 font-semibold text-[var(--muted)]">
              Quiz accuracy: {quizAccuracy === null ? "—" : `${quizAccuracy}%`}
            </span>
            <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-3 py-1 font-semibold text-[var(--muted)]">
              Rethinks solved: {rethinksSolved === null ? "—" : `${rethinksSolved}%`}
            </span>
          </div>
        </div>

        {progress.misconceptions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--ivory)]/60 p-5 text-sm leading-relaxed text-[var(--muted)]">
            Nothing tracked yet. Get a quiz question wrong, or explain your reasoning in the Socratic Tutor, and
            misconceptions the council finds will be listed here.
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--bad)] bg-white p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <AlertCircle className="h-4 w-4 text-[var(--bad)]" aria-hidden />
                Open knowledge gaps
                <span className="rounded-full bg-[var(--bad-wash)] px-2 py-0.5 text-[11px] font-bold text-[var(--bad)]">
                  {open.length}
                </span>
              </h3>
              {open.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--muted)]">Nothing open — all tracked gaps are cleared.</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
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
            <div className="rounded-xl border border-[var(--line)] border-l-2 border-l-[var(--good)] bg-white p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <CheckCircle2 className="h-4 w-4 text-[var(--good)]" aria-hidden />
                Cleared after follow-up
              </h3>
              {cleared.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--muted)]">
                  Answer a targeted follow-up correctly to clear a gap.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {cleared.map((m) => (
                    <li key={m.key} className="flex flex-wrap items-center gap-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--good)]" aria-hidden />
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

        <p className="mt-4 flex items-center gap-2 border-t border-[var(--line)] pt-4 text-xs text-[var(--muted)]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Standalone diagnoses above are not saved to your tracked progress. Quiz and Tutor diagnoses update it
          automatically.
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </p>
      </section>
    </div>
  );
}
