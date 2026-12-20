"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { GraduationCap } from "lucide-react";
import type { Audience, LearningContext, Level } from "@/lib/contracts";

/*
 * Lets the student say what they are studying (subject, level, topic, how they like things explained).
 * Everything is optional. With nothing filled in, requests are exactly what they were before.
 */

const STORAGE_KEY = "study-council:context:v1";

const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";

// Suggestions only: the field accepts any subject.
const SUBJECTS = [
  "Biology",
  "Chemistry",
  "Physics",
  "Computer Science",
  "Mathematics",
  "Further Mathematics",
  "Economics",
  "Business Management",
  "History",
  "Geography",
  "Psychology",
  "English A: Language and Literature",
];

const LEVELS: { value: Level | undefined; label: string }[] = [
  { value: undefined, label: "Any" },
  { value: "SL", label: "SL (Standard)" },
  { value: "HL", label: "HL (Higher)" },
];

const AUDIENCES: { value: Audience | ""; label: string }[] = [
  { value: "", label: "Standard" },
  { value: "eli5", label: "Simple (beginner)" },
  { value: "university", label: "Advanced" },
];

/** Keeps only well-formed values, so a hand-edited or old saved value can never break the page. */
function readContext(value: unknown): LearningContext {
  if (typeof value !== "object" || value === null) return {};
  const v = value as Record<string, unknown>;
  const out: LearningContext = {};
  if (typeof v.subject === "string" && v.subject.trim()) out.subject = v.subject.slice(0, 60);
  if (v.level === "HL" || v.level === "SL") out.level = v.level;
  if (typeof v.topicHint === "string" && v.topicHint.trim()) out.topicHint = v.topicHint.slice(0, 120);
  if (v.audience === "eli5" || v.audience === "high_school" || v.audience === "university") {
    out.audience = v.audience;
  }
  return out;
}

/** The context to send with a request, or undefined when nothing is filled in (so the field is left out entirely). */
export function toRequestContext(context: LearningContext): LearningContext | undefined {
  const cleaned = readContext({
    ...context,
    subject: context.subject?.trim(),
    topicHint: context.topicHint?.trim(),
  });
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

/** Holds the context and remembers it between visits. localStorage is browser-only, so it loads after the first render. */
export function useStoredContext(): [LearningContext, (next: LearningContext) => void] {
  const [context, setContext] = useState<LearningContext>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from localStorage
      if (raw) setContext(readContext(JSON.parse(raw)));
    } catch {
      // Private mode or unreadable value: start empty.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(context));
    } catch {
      // Storage full or blocked: the picker still works, it just will not be remembered.
    }
  }, [loaded, context]);

  return [context, setContext];
}

const INPUT = `min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-violet-300 focus:border-violet-600 focus:ring-4 focus:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`;
const LABEL = "mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-600";

export function ContextPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: LearningContext;
  onChange: (next: LearningContext) => void;
  disabled?: boolean;
}) {
  const set = (patch: Partial<LearningContext>) => onChange({ ...value, ...patch });

  return (
    <fieldset
      disabled={disabled}
      className="mt-4 rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/80 via-white to-fuchsia-50/50 p-4 shadow-sm disabled:opacity-70 sm:p-5"
    >
      <legend className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wide text-violet-900">
        <GraduationCap className="h-3.5 w-3.5" aria-hidden />
        Study context (optional)
      </legend>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="ctx-subject" className={LABEL}>
            Subject
          </label>
          <input
            id="ctx-subject"
            list="ctx-subjects"
            value={value.subject ?? ""}
            maxLength={60}
            onChange={(e: ChangeEvent<HTMLInputElement>) => set({ subject: e.target.value })}
            placeholder="e.g. Physics"
            className={INPUT}
          />
          <datalist id="ctx-subjects">
            {SUBJECTS.map((subject) => (
              <option key={subject} value={subject} />
            ))}
          </datalist>
        </div>

        <div>
          <span id="ctx-level-label" className={LABEL}>
            Level
          </span>
          <div role="group" aria-labelledby="ctx-level-label" className="flex gap-1.5">
            {LEVELS.map(({ value: level, label }) => {
              const active = value.level === level;
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => set({ level })}
                  className={`min-h-11 flex-1 rounded-xl px-2.5 py-2 text-sm font-semibold transition disabled:cursor-not-allowed ${FOCUS} ${
                    active
                      ? "bg-violet-700 text-white shadow-md shadow-violet-700/20"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-violet-300 hover:bg-violet-50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="ctx-topic" className={LABEL}>
            Topic
          </label>
          <input
            id="ctx-topic"
            value={value.topicHint ?? ""}
            maxLength={120}
            onChange={(e: ChangeEvent<HTMLInputElement>) => set({ topicHint: e.target.value })}
            placeholder="e.g. Mechanics"
            className={INPUT}
          />
        </div>

        <div>
          <label htmlFor="ctx-audience" className={LABEL}>
            Explain it
          </label>
          <select
            id="ctx-audience"
            value={value.audience ?? ""}
            onChange={(e: ChangeEvent<HTMLSelectElement>) =>
              set({ audience: e.target.value === "" ? undefined : (e.target.value as Audience) })
            }
            className={INPUT}
          >
            {AUDIENCES.map(({ value: audience, label }) => (
              <option key={label} value={audience}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-600">
        Questions follow exam command terms and the level you pick. Use the same subject and topic wording each
        time so your progress stays grouped by topic.
      </p>
    </fieldset>
  );
}
