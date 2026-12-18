"use client";

export interface DiagnosisBreakdown {
  understands: string[];
  misunderstands: string[];
  evidence: string[];
  underlyingMisconception: string;
  followUpQuestion?: string;
}

export function MisconceptionReport({
  diagnosis,
  onTryFollowUp,
}: {
  diagnosis: DiagnosisBreakdown;
  onTryFollowUp?: (question: string) => void;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Header summary strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-violet-700">
            Misconception Diagnosis
          </p>
          <h4 className="text-base font-bold text-slate-900">
            Reasoning &amp; Concept Diagnostic Report
          </h4>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          4-Part Breakdown
        </span>
      </div>

      {/* 2x2 diagnostic cards */}
      <div className="grid gap-3.5 md:grid-cols-2">
        {/* What the student understands */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-800">
            What You Understand
          </p>
          {diagnosis.understands.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-800">
              {diagnosis.understands.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">
              Starting foundation noted — try connecting a specific mechanism or example.
            </p>
          )}
        </div>

        {/* What they misunderstand */}
        <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-rose-800">
            What You Misunderstand
          </p>
          {diagnosis.misunderstands.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-800">
              {diagnosis.misunderstands.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">No direct contradiction found yet.</p>
          )}
        </div>

        {/* Evidence from their explanation */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-sky-800">
            Evidence From Your Explanation
          </p>
          {diagnosis.evidence.length > 0 ? (
            <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-800">
              {diagnosis.evidence.map((quoteOrFact, idx) => (
                <li key={idx} className="italic text-slate-800">
                  “{quoteOrFact.replace(/^[“"]+|[”"]+$/g, "")}”
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">Based on your submitted response above.</p>
          )}
        </div>

        {/* Underlying misconception */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-900">
            Underlying Misconception
          </p>
          <p className="text-sm font-medium leading-relaxed text-slate-900">
            {diagnosis.underlyingMisconception}
          </p>
        </div>
      </div>

      {/* Optional targeted follow-up prompt */}
      {diagnosis.followUpQuestion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50/60 p-3.5 text-sm">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wide text-violet-800">
              Targeted Follow-Up
            </p>
            <p className="mt-0.5 text-slate-800">{diagnosis.followUpQuestion}</p>
          </div>
          {onTryFollowUp && (
            <button
              type="button"
              onClick={() => onTryFollowUp(diagnosis.followUpQuestion!)}
              className="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
            >
              Try Follow-Up
            </button>
          )}
        </div>
      )}
    </div>
  );
}
