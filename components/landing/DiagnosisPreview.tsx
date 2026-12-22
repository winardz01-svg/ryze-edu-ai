const UNDERSTANDS = [
  "Forces come in pairs that are equal and opposite.",
  "The normal force from the table acts on the book.",
];

const MISUNDERSTANDS = [
  "Any two equal and opposite forces count as a Newton's third law pair.",
];

const EVIDENCE = "The weight of the book and the normal force from the table on the book.";

const SOCRATIC_PROMPT =
  "Both forces in your pair act on the book. A third-law pair must act on two different objects. Which object does the Earth pull on?";

const FOLLOW_UP = {
  question:
    "A book rests on a table. The table pushes up on the book with a normal force. Which statement is correct?",
  options: [
    "The normal force and the weight are a third-law pair because they are equal and opposite.",
    "The normal force is the reaction to the book pushing down on the table.",
    "There is no reaction force because the book is at rest.",
    "The weight of the book is the reaction to the normal force.",
  ],
  correctIndex: 1,
  explanation:
    "The third-law pair is the book pushing down on the table and the table pushing up on the book. Weight and normal force both act on the book. They balance, but they are not a pair.",
};

export function DiagnosisPreview() {
  return (
    <figure className="border border-[var(--line-dark)] bg-[var(--ivory)] text-[var(--ink)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-3.5 sm:px-7">
        <figcaption className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[var(--muted)]">
          Reasoning &amp; concept diagnostic report
        </figcaption>
        <span className="border border-[var(--accent)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent-ink)]">
          Sample output
        </span>
      </div>

      <div className="p-5 sm:p-7">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[var(--accent-ink)]">
          Misconception detected
        </p>
        <h3 className="serif mt-2 max-w-xl text-[27px] leading-[1.08] sm:text-[32px]">
          Weight and normal force are treated as a third-law pair.
        </h3>

        <div className="mt-6 grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2">
          <div className="bg-[var(--paper)] p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
              What you understand
            </p>
            <ul className="mt-2.5 space-y-1.5 text-[13.5px] leading-snug">
              {UNDERSTANDS.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 bg-[var(--ink)]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-[var(--paper)] p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent-ink)]">
              What you misunderstand
            </p>
            <ul className="mt-2.5 space-y-1.5 text-[13.5px] leading-snug">
              {MISUNDERSTANDS.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden className="mt-[7px] h-1 w-1 shrink-0 bg-[var(--accent)]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-[var(--paper)] p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
              Evidence from your explanation
            </p>
            <p className="serif mt-2 text-[17px] italic leading-snug">&ldquo;{EVIDENCE}&rdquo;</p>
          </div>
          <div className="bg-[var(--paper)] p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
              Underlying misconception
            </p>
            <p className="mt-2 text-[13.5px] font-medium leading-snug">
              Equal and opposite forces on the same object are not a third-law pair.
            </p>
          </div>
        </div>

        <div className="mt-4 border-l-2 border-[var(--accent)] bg-[var(--paper)] p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--accent-ink)]">
            Guiding question · not the answer
          </p>
          <p className="serif mt-1.5 text-[20px] leading-snug">{SOCRATIC_PROMPT}</p>
        </div>

        <div className="mt-4 border border-[var(--line)] bg-[var(--paper)] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
              Targeted follow-up
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted)]">
              Next difficulty · easier
            </p>
          </div>
          <p className="mt-2 text-sm font-semibold leading-snug">{FOLLOW_UP.question}</p>
          <ul className="mt-3 space-y-1.5">
            {FOLLOW_UP.options.map((option, i) => {
              const correct = i === FOLLOW_UP.correctIndex;
              return (
                <li
                  key={option}
                  className={`flex gap-2.5 border px-3 py-2 text-[12.5px] leading-snug ${
                    correct
                      ? "border-[var(--ink)] bg-[var(--ivory)]"
                      : "border-[var(--line)] text-[var(--muted)]"
                  }`}
                >
                  <span className="font-mono text-[10.5px]">{String.fromCharCode(65 + i)}</span>
                  <span>{option}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
            Correct answer B. {FOLLOW_UP.explanation}
          </p>
        </div>
      </div>

      <p className="border-t border-[var(--line)] px-5 py-3 font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-[var(--muted)] sm:px-7">
        Illustrative output for the sample quiz. Real diagnoses read your own words. AI can be wrong.
      </p>
    </figure>
  );
}
