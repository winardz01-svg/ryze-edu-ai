"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import type { StudyAgentName } from "@/lib/contracts";

/* Live progress of the four agents while a study pack is being made. */

export type CouncilMemberState = { state: "working" } | { state: "done" | "failed"; ms: number };
export type CouncilState = Record<StudyAgentName, CouncilMemberState>;

export const startCouncil = (): CouncilState => ({
  summary: { state: "working" },
  tutor: { state: "working" },
  quiz: { state: "working" },
  analogy: { state: "working" },
});

const MEMBERS: { id: StudyAgentName; label: string }[] = [
  { id: "summary", label: "Summarizer" },
  { id: "tutor", label: "Socratic Tutor" },
  { id: "quiz", label: "Quiz Master" },
  { id: "analogy", label: "Analogy" },
];

// Full class strings so Tailwind can see them.
const TONE = {
  working: "border-violet-200 bg-white text-slate-800",
  done: "border-emerald-200 bg-emerald-50 text-emerald-900",
  failed: "border-rose-200 bg-rose-50 text-rose-900",
} as const;

export function CouncilStatus({ council }: { council: CouncilState }) {
  const finished = MEMBERS.filter(({ id }) => council[id].state !== "working").length;

  return (
    <div role="status" aria-live="polite" className="mt-5">
      <p className="mb-2 text-center text-sm font-medium text-slate-700">
        The council is meeting — {finished} of 4 agents finished
      </p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {MEMBERS.map(({ id, label }) => {
          const member = council[id];
          return (
            <li
              key={id}
              className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-semibold shadow-sm transition ${TONE[member.state]}`}
            >
              {member.state === "working" && <Loader2 aria-hidden className="h-4 w-4 shrink-0 animate-spin text-violet-700" />}
              {member.state === "done" && <CheckCircle2 aria-hidden className="h-4 w-4 shrink-0 text-emerald-600" />}
              {member.state === "failed" && <XCircle aria-hidden className="h-4 w-4 shrink-0 text-rose-600" />}
              <span className="min-w-0">
                <span className="block truncate">{label}</span>
                <span className="block text-xs font-normal opacity-80">
                  {member.state === "working"
                    ? "working…"
                    : `${member.state === "done" ? "done" : "failed"} in ${(member.ms / 1000).toFixed(1)}s`}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-center text-xs text-slate-600">Free models can take up to a minute.</p>
    </div>
  );
}
