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
      className="ws-surface ws-pop mt-5 overflow-hidden rounded-xl"
    >
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="ws-label">AI Council</p>
            <h3 className="mt-1 text-base font-bold tracking-tight">
              The council is meeting
            </h3>
          </div>
          <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-3 py-1 text-xs font-bold tabular-nums text-[var(--ink)]">
            {finished} of 4 finished
          </span>
        </div>

        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {AGENTS.map((agent) => {
            const member = council[agent.id];
            const Icon = agent.icon;
            const tone =
              member.state === "working"
                ? "border-[var(--line)] bg-white text-[var(--ink)]"
                : member.state === "done"
                  ? "border-[var(--good)]/25 bg-[var(--good-wash)] text-[var(--good)]"
                  : "border-[var(--bad)]/25 bg-[var(--bad-wash)] text-[var(--bad)]";
            return (
              <li
                key={agent.id}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 transition ${tone}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${agent.solid}`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{agent.label}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[11px] font-medium opacity-85">
                    {member.state === "working" && (
                      <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${agent.dot}`} />
                    )}
                    {member.state === "done" && <CheckCircle2 className="h-3 w-3" aria-hidden />}
                    {member.state === "failed" && <XCircle className="h-3 w-3" aria-hidden />}
                    {member.state === "working"
                      ? "working…"
                      : `${member.state === "done" ? "done" : "failed"} in ${(member.ms / 1000).toFixed(1)}s`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 rounded-lg border border-[var(--line)] bg-[var(--ivory)]/60 p-3 text-[var(--ink)]">
          <AILoadingState
            steps={steps}
            collapseWhenDone={false}
            className="justify-start [&>div]:w-full [&>div]:max-w-none"
          />
        </div>

        <p className="mt-2 text-xs text-[var(--muted)]">
          Free models can take up to a minute. Each agent finishes on its own.
        </p>
      </div>
    </section>
  );
}
