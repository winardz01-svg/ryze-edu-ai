"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, BookOpen, Network } from "lucide-react";
import { MindMap } from "@/components/MindMap";
import type { StudyPack } from "@/lib/contracts";

export function MindMapWorkspace({
  pack,
  packMaterial,
  topic,
  onOpenCouncil,
}: {
  pack: StudyPack | null;
  packMaterial: string;
  topic: string;
  onOpenCouncil: () => void;
}) {
  const [topicInput, setTopicInput] = useState("");
  const [notesInput, setNotesInput] = useState("");
  const [custom, setCustom] = useState<{ topic: string; material: string; nonce: number } | null>(null);

  const summary = pack?.summary.ok ? pack.summary.data : null;

  function buildCustom(event: FormEvent) {
    event.preventDefault();
    const trimmed = topicInput.trim();
    if (trimmed.length < 2) return;
    setCustom({ topic: trimmed, material: notesInput.trim(), nonce: Date.now() });
  }

  return (
    <div className="space-y-6">
      <header className="ws-rise flex flex-col gap-5 border-b border-[var(--line)] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="ws-label">Visual learning</p>
          <h1
            id="view-mindmap-title"
            tabIndex={-1}
            className="serif mt-2 text-[clamp(2rem,4.4vw,3rem)] leading-[1.04] tracking-[-0.02em] outline-none"
          >
            Mind Maps
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-[15px]">
            Explore a topic as connected branches. Click any hub, sub-topic or detail to inspect it, zoom in,
            or expand a branch deeper.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCouncil}
          className="ws-btn ws-btn-secondary min-h-10 shrink-0 px-4 py-2 text-sm"
        >
          <BookOpen className="h-4 w-4" aria-hidden />
          Open AI Council
        </button>
      </header>

      {/* Map any topic */}
      <form
        onSubmit={buildCustom}
        className="ws-surface grid gap-3 p-4 sm:grid-cols-[1fr_1.2fr_auto] sm:items-end sm:p-5"
      >
        <div>
          <label htmlFor="map-topic" className="ws-label mb-1.5 block">
            Map a topic
          </label>
          <input
            id="map-topic"
            type="text"
            required
            minLength={2}
            value={topicInput}
            onChange={(e) => setTopicInput(e.target.value)}
            placeholder={topic || "e.g. Newton's laws of motion"}
            className="ws-field min-h-11 w-full px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label htmlFor="map-notes" className="ws-label mb-1.5 block">
            Notes or focus (optional)
          </label>
          <input
            id="map-notes"
            type="text"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="e.g. focus on exam command terms"
            className="ws-field min-h-11 w-full px-3.5 py-2.5 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="ws-btn ws-btn-primary min-h-11 px-4 py-2.5 text-sm">
            <Network className="h-4 w-4" aria-hidden />
            Build map
          </button>
          {custom && (
            <button
              type="button"
              onClick={() => setCustom(null)}
              className="ws-btn ws-btn-secondary min-h-11 px-4 py-2.5 text-sm"
            >
              {summary ? "Use study pack map" : "Clear"}
            </button>
          )}
        </div>
      </form>

      {custom ? (
        <div className="ws-rise">
          <p className="mb-3 text-xs text-[var(--muted)]">
            Mapping: <span className="font-semibold text-[var(--ink)]">{custom.topic}</span>
          </p>
          <MindMap
            key={`custom-${custom.nonce}`}
            topic={custom.topic}
            bullets={[]}
            material={custom.material}
          />
        </div>
      ) : summary ? (
        <div>
          <p className="mb-3 text-xs text-[var(--muted)]">
            From your current study pack:{" "}
            <span className="font-semibold text-[var(--ink)]">{summary.title}</span>
          </p>
          <MindMap
            key={`pack-${summary.title}`}
            topic={summary.title}
            bullets={summary.bullets}
            material={packMaterial}
          />
        </div>
      ) : (
        <div className="ws-surface flex flex-col items-center justify-center rounded-xl border-dashed px-6 py-12 text-center">
          <Network className="h-7 w-7 text-[var(--accent-ink)]" aria-hidden />
          <p className="serif mt-3 text-2xl">No study pack yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--muted)]">
            Build a study pack first and its key points will become a mind map here. Or type a topic above to
            map it directly.
          </p>
          <button
            type="button"
            onClick={onOpenCouncil}
            className="ws-btn ws-btn-primary mt-5 min-h-10 px-4 py-2 text-sm"
          >
            Go to AI Council
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
