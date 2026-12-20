"use client";

import AILoadingState, { type AgentStep } from "@/components/kokonutui/ai-loading";
import { AGENTS } from "@/components/agentMeta";
import { CheckCircle2, XCircle } from "lucide-react";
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

export function CouncilStatus({ council }: { council: CouncilState }) {
  const finished = AGENTS.filter(({ id }) => council[id].state !== "working").length;

  const steps: AgentStep[] = AGENTS.map(({ id, label, role }) => {
    const member = council[id];
    if (member.state === "working") {
      return { id, label, status: "running", detail: [`${role}: waiting for the model reply…`] };
    }
    return {
      id,
      label,
      status: member.state === "done" ? "done" : "error",
      detail: [`${member.state === "done" ? "Finished" : "Failed"} in ${(member.ms / 1000).toFixed(1)}s`],
    };
  });

  return (
    <section
      role="status"
      aria-live="polite"
      className="mt-5 overflow-hidden rounded-3xl border border-violet-200/70 bg-white/85 shadow-xl shadow-violet-950/[0.06] backdrop-blur-md"
    >
      <div aria-hidden className="h-1 bg-gradient-to-r from-violet-600 via-fuchsia-500 to-cyan-400" />
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-violet-700">AI Council</p>
            <h3 className="mt-0.5 text-base font-bold tracking-tight text-slate-950">
              The council is meeting
            </h3>
          </div>
          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-900">
            {finished} of 4 finished
          </span>
        </div>

        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {AGENTS.map((agent) => {
            const member = council[agent.id];
            const Icon = agent.icon;
            const tone =
              member.state === "working"
                ? "border-slate-200 bg-slate-50/80 text-slate-800"
                : member.state === "done"
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
                  : "border-rose-200 bg-rose-50/80 text-rose-950";
            return (
              <li
                key={agent.id}
                className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition ${tone}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm ${agent.gradient}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{agent.label}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium opacity-80">
                    {member.state === "working" && (
                      <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${agent.dot}`} />
                    )}
                    {member.state === "done" && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                    {member.state === "failed" && <XCircle className="h-3 w-3 text-rose-600" />}
                    {member.state === "working"
                      ? "working…"
                      : `${member.state === "done" ? "done" : "failed"} in ${(member.ms / 1000).toFixed(1)}s`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 text-slate-800">
          <AILoadingState
            steps={steps}
            collapseWhenDone={false}
            className="justify-start [&>div]:w-full [&>div]:max-w-none"
          />
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Free models can take up to a minute. Each agent finishes on its own.
        </p>
      </div>
    </section>
  );
}
