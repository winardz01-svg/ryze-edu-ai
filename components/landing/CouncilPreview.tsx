"use client";

import { useState, type KeyboardEvent } from "react";
import { Check, X } from "lucide-react";
import { SAMPLE_PACK } from "@/lib/samplePack";

type TabId = "summary" | "tutor" | "quiz" | "analogy";

interface AgentTab {
  id: TabId;
  index: string;
  name: string;
  role: string;
  blurb: string;
  points: string[];
}

const TABS: AgentTab[] = [
  {
    id: "summary",
    index: "01",
    name: "Summarizer",
    role: "Key ideas",
    blurb: "Turns notes or a topic into five clear points you can build from.",
    points: ["Five bullet summary", "Works from notes or a topic name", "Tailored to your subject and SL/HL level"],
  },
  {
    id: "tutor",
    index: "02",
    name: "Socratic Tutor",
    role: "Guided questions",
    blurb: "Three step-by-step questions. Hints stay hidden until you ask for them.",
    points: ["Three questions in steps", "Reveal a hint only when needed", "Explain your thinking in your own words"],
  },
  {
    id: "quiz",
    index: "03",
    name: "Quiz Master",
    role: "Practice check",
    blurb: "Three multiple-choice questions, each with an explanation for the answer.",
    points: ["Three questions, four options each", "Instant feedback with explanations", "Answers feed the reasoning diagnosis"],
  },
  {
    id: "analogy",
    index: "04",
    name: "Analogy Generator",
    role: "Intuition builder",
    blurb: "Explains the hardest concept with one memorable comparison — and says where it breaks down.",
    points: ["One analogy for the hardest idea", "Includes where the analogy breaks down", "Made to make an abstract idea concrete"],
  },
];

const SUMMARY = SAMPLE_PACK.summary.ok ? SAMPLE_PACK.summary.data : null;
const TUTOR = SAMPLE_PACK.tutor.ok ? SAMPLE_PACK.tutor.data : null;
const QUIZ = SAMPLE_PACK.quiz.ok ? SAMPLE_PACK.quiz.data : null;
const ANALOGY = SAMPLE_PACK.analogy.ok ? SAMPLE_PACK.analogy.data : null;

export function CouncilPreview() {
  const [active, setActive] = useState<TabId>("summary");
  const tab = TABS.find((item) => item.id === active) ?? TABS[0];

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const order = TABS.map((item) => item.id);
    const current = order.indexOf(active);
    const next = order[(current + (event.key === "ArrowRight" ? 1 : order.length - 1)) % order.length];
    setActive(next);
    document.getElementById(`council-tab-${next}`)?.focus();
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="AI Council agents"
        onKeyDown={moveFocus}
        className="grid grid-cols-2 gap-x-5 border-b border-[var(--line)] md:grid-cols-4 md:gap-x-8"
      >
        {TABS.map((item) => {
          const selected = item.id === active;
          return (
            <button
              key={item.id}
              id={`council-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="council-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(item.id)}
              className={`group border-t-2 pb-4 pt-3 text-left transition-colors ${
                selected
                  ? "border-[var(--accent)]"
                  : "border-[var(--line)] hover:border-[var(--ink)]"
              }`}
            >
              <span
                className={`font-mono text-[10.5px] uppercase tracking-[0.2em] ${
                  selected ? "text-[var(--accent-ink)]" : "text-[var(--muted)]"
                }`}
              >
                {item.index}
              </span>
              <span
                className={`mt-1 block text-[15px] font-semibold leading-snug sm:text-base ${
                  selected ? "text-[var(--ink)]" : "text-[var(--muted)] group-hover:text-[var(--ink)]"
                }`}
              >
                {item.name}
              </span>
              <span className="mt-0.5 hidden font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)] sm:block">
                {item.role}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="council-panel"
        role="tabpanel"
        aria-labelledby={`council-tab-${active}`}
        className="mt-8 border border-[var(--line)] bg-[var(--paper)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-3 sm:px-7">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[var(--muted)]">
            AI Council / {tab.name}
          </p>
          <span className="border border-[var(--line)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Sample theme · Newton&apos;s laws
          </span>
        </div>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_290px]">
          <div key={active} className="panel-enter min-h-[400px] p-5 sm:p-8" aria-live="polite">
            {active === "summary" && SUMMARY && (
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="serif text-[28px] leading-tight sm:text-[32px]">{SUMMARY.title}</h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
                    Key points · 5
                  </span>
                </div>
                <ol className="mt-6">
                  {SUMMARY.bullets.map((bullet, i) => (
                    <li
                      key={bullet}
                      className="flex gap-4 border-t border-[var(--line)] py-3.5 text-[14.5px] leading-relaxed last:border-b"
                    >
                      <span className="mt-1 shrink-0 font-mono text-[11px] text-[var(--accent-ink)]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {active === "tutor" && TUTOR && (
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="serif text-[28px] leading-tight sm:text-[32px]">Work through it step by step</h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
                    3 questions
                  </span>
                </div>
                <ol className="mt-6 space-y-3">
                  {TUTOR.map((item, i) => (
                    <li key={item.question} className="border border-[var(--line)] bg-[var(--ivory)] p-4 sm:p-5">
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--accent-ink)]">
                        Step {i + 1}
                      </p>
                      <p className="mt-1.5 text-[15px] font-medium leading-relaxed">{item.question}</p>
                      {i === 0 && (
                        <>
                          <p className="mt-3 border border-dashed border-[var(--line)] bg-[var(--paper)] p-3 text-sm text-[var(--muted)]">
                            Try it yourself first. Explain your thinking, then check it.
                          </p>
                          <details className="group mt-3 text-sm">
                            <summary className="cursor-pointer font-semibold text-[var(--accent-ink)]">
                              Show hint
                            </summary>
                            <p className="mt-2 bg-[var(--paper)] p-3 leading-relaxed">{item.hint}</p>
                          </details>
                        </>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {active === "quiz" && QUIZ && QUIZ[0] && (
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--accent-ink)]">
                    Question 1 of 3
                  </p>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
                    Multiple choice
                  </span>
                </div>
                <h3 className="serif mt-2 text-[24px] leading-snug sm:text-[28px]">{QUIZ[0].question}</h3>
                <ul className="mt-5 space-y-2">
                  {QUIZ[0].options.map((option, i) => {
                    const correct = i === QUIZ[0].correctIndex;
                    const chosenTrap = i === 0 && QUIZ[0].correctIndex !== 0;
                    return (
                      <li
                        key={option}
                        className={`flex items-start justify-between gap-4 border px-4 py-3 text-[14px] leading-snug ${
                          correct
                            ? "border-[var(--ink)] bg-[var(--ivory)]"
                            : chosenTrap
                              ? "border-[var(--accent)] bg-[var(--accent-wash)]"
                              : "border-[var(--line)] bg-[var(--paper)] text-[var(--muted)]"
                        }`}
                      >
                        <span>
                          <span className="mr-3 font-mono text-[11px] text-[var(--muted)]">
                            {String.fromCharCode(65 + i)}
                          </span>
                          {option}
                        </span>
                        {correct && <Check aria-label="Correct answer" className="mt-0.5 h-4 w-4 shrink-0" />}
                        {chosenTrap && <X aria-label="Selected answer" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-ink)]" />}
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-4 border-l-2 border-[var(--accent)] pl-4 text-sm leading-relaxed">
                  <strong>Option A is the common trap. </strong>
                  {QUIZ[0].explanation}
                </p>
                <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
                  Preview state · option A selected
                </p>
              </div>
            )}

            {active === "analogy" && ANALOGY && (
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="serif text-[28px] leading-tight sm:text-[32px]">A cart in a quiet car park</h3>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
                    Hardest concept · analogy
                  </span>
                </div>
                <p className="serif mt-5 whitespace-pre-wrap text-[21px] leading-[1.5] sm:text-[23px]">{ANALOGY}</p>
              </div>
            )}
          </div>

          <aside className="border-t border-[var(--line)] bg-[var(--ivory)] p-5 sm:p-7 lg:border-l lg:border-t-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent-ink)]">
              Agent {tab.index}
            </p>
            <h3 className="serif mt-2 text-[26px] leading-tight">{tab.name}</h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">{tab.blurb}</p>
            <ul className="mt-5 space-y-2.5 border-t border-[var(--line)] pt-4">
              {tab.points.map((point) => (
                <li key={point} className="flex gap-2.5 text-[13px] leading-snug">
                  <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 bg-[var(--accent)]" />
                  {point}
                </li>
              ))}
            </ul>
            <p className="mt-6 border-t border-[var(--line)] pt-4 text-xs leading-relaxed text-[var(--muted)]">
              All four agents run at the same time from one study material.
            </p>
          </aside>
        </div>

        <p className="border-t border-[var(--line)] px-5 py-3 font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-[var(--muted)] sm:px-7">
          UI preview built from the in-app sample study pack. Live answers come from AI and can be wrong.
        </p>
      </div>
    </div>
  );
}
