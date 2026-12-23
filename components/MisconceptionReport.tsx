"use client";

import { AlertTriangle, CheckCircle2, Flag, Quote } from "lucide-react";

export interface DiagnosisBreakdown {
  understands: string[];
  misunderstands: string[];
  evidence: string[];
  underlyingMisconception: string;
  followUpQuestion?: string;
}

function ReportCard({
  title,
  icon,
  tone,
  index = 0,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  tone: "good" | "bad" | "neutral" | "warn";
  index?: number;
  children: React.ReactNode;
}) {
  const tones = {
    good: "border-[var(--good)]/25 bg-[var(--good-wash)]",
    bad: "border-[var(--bad)]/25 bg-[var(--bad-wash)]",
    neutral: "border-[var(--line)] bg-white",
    warn: "border-[var(--accent)]/35 bg-[var(--accent-wash)]",
  }[tone];
  const heading = {
    good: "text-[var(--good)]",
    bad: "text-[var(--bad)]",
    neutral: "text-[var(--ink)]",
    warn: "text-[var(--accent-ink)]",
  }[tone];
  return (
    <div
      className={`ws-pop rounded-xl border p-4 ${tones}`}
      style={{ "--pop-index": index } as React.CSSProperties}
    >
      <p className={`mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide ${heading}`}>
        {icon}
        {title}
      </p>
      {children}
    </div>
  );
}

export function MisconceptionReport({
  diagnosis,
  onTryFollowUp,
}: {
  diagnosis: DiagnosisBreakdown;
  onTryFollowUp?: (question: string) => void;
}) {
  return (
    <div className="ws-surface space-y-4 rounded-xl p-4 sm:p-5">
      {/* Header summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
        <div>
          <p className="ws-label">Misconception diagnosis</p>
          <h4 className="serif mt-0.5 text-xl leading-tight">
            Reasoning &amp; Concept Report
          </h4>
        </div>
        <span className="rounded-full border border-[var(--line)] bg-[var(--ivory)] px-3 py-1 text-xs font-semibold text-[var(--muted)]">
          4-part breakdown
        </span>
      </div>

      {/* 2x2 diagnostic cards */}
      <div className="grid gap-3 md:grid-cols-2">
        <ReportCard
          index={0}
          title="What you understand"
          tone="good"
          icon={<CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
        >
          {diagnosis.understands.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-[var(--ink)]">
              {diagnosis.understands.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--muted)]">
              Starting foundation noted — try connecting a specific mechanism or example.
            </p>
          )}
        </ReportCard>

        <ReportCard
          index={1}
          title="What you misunderstand"
          tone="bad"
          icon={<AlertTriangle className="h-3.5 w-3.5" aria-hidden />}
        >
          {diagnosis.misunderstands.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-[var(--ink)]">
              {diagnosis.misunderstands.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--muted)]">No direct contradiction found yet.</p>
          )}
        </ReportCard>

        <ReportCard
          index={2}
          title="Evidence from your explanation"
          tone="neutral"
          icon={<Quote className="h-3.5 w-3.5" aria-hidden />}
        >
          {diagnosis.evidence.length > 0 ? (
            <ul className="space-y-1.5 text-sm text-[var(--ink)]">
              {diagnosis.evidence.map((quoteOrFact, idx) => (
                <li key={idx} className="border-l-2 border-[var(--line-strong)] pl-3 italic">
                  “{quoteOrFact.replace(/^[“"]+|[”"]+$/g, "")}”
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--muted)]">Based on your submitted response above.</p>
          )}
        </ReportCard>

        <ReportCard
          index={3}
          title="Underlying misconception"
          tone="warn"
          icon={<Flag className="h-3.5 w-3.5" aria-hidden />}
        >
          <p className="text-sm font-medium leading-relaxed text-[var(--ink)]">
            {diagnosis.underlyingMisconception}
          </p>
        </ReportCard>
      </div>

      {/* Optional targeted follow-up prompt */}
      {diagnosis.followUpQuestion && (
        <div
          className="ws-pop flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line-strong)] bg-[var(--ivory)]/70 p-3.5 text-sm"
          style={{ "--pop-index": 4 } as React.CSSProperties}
        >
          <div className="max-w-2xl">
            <p className="ws-label">Targeted follow-up</p>
            <p className="mt-1 leading-relaxed text-[var(--ink)]">{diagnosis.followUpQuestion}</p>
          </div>
          {onTryFollowUp && (
            <button
              type="button"
              onClick={() => onTryFollowUp(diagnosis.followUpQuestion!)}
              className="ws-btn ws-btn-primary min-h-9 px-4 py-2 text-xs"
            >
              Try follow-up
            </button>
          )}
        </div>
      )}
    </div>
  );
}
