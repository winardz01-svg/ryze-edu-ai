"use client";

import { FormEvent, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Lightbulb,
  ListChecks,
  Loader2,
  MessageCircleQuestion,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { QuizQuestion, StudyPack, Summary, TutorQuestion } from "./api/study/route";

const MAX_INPUT_CHARS = 12_000;

const AGENTS = [
  { id: "summary", label: "Summarizer", icon: BookOpen },
  { id: "tutor", label: "Socratic Tutor", icon: MessageCircleQuestion },
  { id: "quiz", label: "Quiz Master", icon: ListChecks },
  { id: "analogy", label: "Analogy", icon: Lightbulb },
] as const;

type AgentId = (typeof AGENTS)[number]["id"];

const EXAMPLES = ["Bernoulli's principle", "Photosynthesis", "Causes of World War I"];

function SummaryView({ summary }: { summary: Summary }) {
  return (
    <div>
      <h3 className="mb-4 text-lg font-semibold">{summary.title}</h3>
      <ol className="space-y-3">
        {summary.bullets.map((bullet, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
              {i + 1}
            </span>
            <p className="leading-relaxed text-slate-700">{bullet}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TutorView({ questions }: { questions: TutorQuestion[] }) {
  return (
    <ol className="space-y-5">
      {questions.map((item, i) => (
        <li key={i} className="rounded-xl border border-slate-200 p-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-indigo-600">
            Step {i + 1}
          </p>
          <p className="font-medium leading-relaxed">{item.question}</p>
          <textarea
            aria-label={`Your answer to step ${i + 1}`}
            placeholder="Try it yourself first…"
            rows={2}
            className="mt-3 w-full rounded-lg border border-slate-200 p-3 text-sm outline-none focus:border-indigo-500"
          />
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer font-medium text-indigo-600">Show hint</summary>
            <p className="mt-2 rounded-lg bg-amber-50 p-3 text-amber-900">{item.hint}</p>
          </details>
        </li>
      ))}
    </ol>
  );
}

function QuizView({ questions }: { questions: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const answered = Object.keys(answers).length;
  const score = questions.filter((q, i) => answers[i] === q.correctIndex).length;

  return (
    <div className="space-y-6">
      {questions.map((q, qi) => {
        const chosen = answers[qi];
        const locked = chosen !== undefined;

        return (
          <fieldset key={qi}>
            <legend className="mb-3 font-medium">
              {qi + 1}. {q.question}
            </legend>
            <div className="space-y-2">
              {q.options.map((option, oi) => {
                const isCorrect = locked && oi === q.correctIndex;
                const isWrong = locked && oi === chosen && oi !== q.correctIndex;

                return (
                  <button
                    key={oi}
                    type="button"
                    disabled={locked}
                    onClick={() => setAnswers((prev) => ({ ...prev, [qi]: oi }))}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition ${
                      isCorrect
                        ? "border-emerald-500 bg-emerald-50"
                        : isWrong
                          ? "border-rose-500 bg-rose-50"
                          : locked
                            ? "border-slate-200 opacity-60"
                            : "border-slate-200 hover:border-indigo-400 hover:bg-indigo-50"
                    }`}
                  >
                    <span>{option}</span>
                    {isCorrect && (
                      <CheckCircle2 aria-label="Correct" className="h-5 w-5 shrink-0 text-emerald-600" />
                    )}
                    {isWrong && (
                      <XCircle aria-label="Incorrect" className="h-5 w-5 shrink-0 text-rose-600" />
                    )}
                  </button>
                );
              })}
            </div>
            {locked && (
              <p role="status" className="mt-3 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
                <strong>{chosen === q.correctIndex ? "Correct. " : "Not quite. "}</strong>
                {q.explanation}
              </p>
            )}
          </fieldset>
        );
      })}

      {answered === questions.length && (
        <div className="flex items-center justify-between rounded-xl bg-indigo-600 p-4 text-white">
          <p className="font-semibold">
            You scored {score} / {questions.length}
          </p>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="flex items-center gap-2 rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25"
          >
            <RotateCcw className="h-4 w-4" /> Retry
          </button>
        </div>
      )}
    </div>
  );
}

function AgentPanel({ id, pack }: { id: AgentId; pack: StudyPack }) {
  const result = pack[id];

  if (!result.ok) {
    return (
      <div role="alert" className="flex gap-3 rounded-xl bg-rose-50 p-4 text-rose-800">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <p>
          This agent could not finish: {result.error} Generate again to retry.
        </p>
      </div>
    );
  }

  return (
    <>
      {id === "summary" && pack.summary.ok && <SummaryView summary={pack.summary.data} />}
      {id === "tutor" && pack.tutor.ok && <TutorView questions={pack.tutor.data} />}
      {id === "quiz" && pack.quiz.ok && <QuizView questions={pack.quiz.data} />}
      {id === "analogy" && pack.analogy.ok && (
        <p className="whitespace-pre-wrap leading-relaxed text-slate-700">{pack.analogy.data}</p>
      )}
      <p className="mt-6 border-t border-slate-100 pt-3 text-xs text-slate-400">
        Answered by {result.model}. AI can be wrong, so check important facts against your notes.
      </p>
    </>
  );
}

export default function Home() {
  const [material, setMaterial] = useState("");
  const [pack, setPack] = useState<StudyPack | null>(null);
  const [packId, setPackId] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<AgentId>("summary");

  async function generate(event: FormEvent) {
    event.preventDefault();
    if (loading || material.trim().length < 3) return;

    setLoading(true);
    setError("");
    setPack(null);

    try {
      const response = await fetch("/api/study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ material }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        throw new Error(data?.error ?? "The server did not respond properly. Try again.");
      }
      setPack(data as StudyPack);
      setPackId((n) => n + 1);
      setTab("summary");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex rounded-2xl bg-indigo-600 p-3 text-white">
            <GraduationCap className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Study Council</h1>
          <p className="mt-2 text-slate-600">Four AI agents. One topic. Actually understand it.</p>
        </header>

        <form onSubmit={generate} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <label htmlFor="material" className="mb-2 block text-sm font-semibold">
            Paste your notes or type a topic
          </label>
          <textarea
            id="material"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            maxLength={MAX_INPUT_CHARS}
            rows={7}
            placeholder="e.g. Newton's third law, or a page of your biology notes"
            className="w-full resize-y rounded-xl border border-slate-200 p-4 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => setMaterial(example)}
                  className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:border-indigo-400 hover:text-indigo-700"
                >
                  {example}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-400">
              {material.length} / {MAX_INPUT_CHARS}
            </span>
          </div>
          <button
            type="submit"
            disabled={loading || material.trim().length < 3}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
            {loading ? "The council is meeting…" : "Generate Study Pack"}
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
            {error}
          </p>
        )}

        {loading && (
          <div role="status" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {AGENTS.map(({ id, label, icon: Icon }) => (
              <div key={id} className="animate-pulse rounded-xl bg-white p-4 text-center ring-1 ring-slate-200">
                <Icon className="mx-auto mb-2 h-6 w-6 text-indigo-500" />
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-slate-400">thinking</p>
              </div>
            ))}
            <p className="col-span-full text-center text-xs text-slate-500">
              Free models can take up to a minute.
            </p>
          </div>
        )}

        {pack && (
          <section className="mt-6">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AGENTS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={tab === id}
                  onClick={() => setTab(id)}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    tab === id
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-indigo-50"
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
                className="mt-3 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200"
              >
                <AgentPanel id={id} pack={pack} />
              </div>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
