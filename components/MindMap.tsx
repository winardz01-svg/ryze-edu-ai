"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import Loader from "@/components/kokonutui/loader";

export interface MindMapSubtopic {
  label: string;
  details: string[];
}

export interface MindMapBranch {
  label: string;
  color: "violet" | "emerald" | "sky" | "amber" | "rose";
  subtopics: MindMapSubtopic[];
}

export interface MindMapData {
  center: string;
  examFocus?: string;
  branches: MindMapBranch[];
}

const PALETTE: Record<
  MindMapBranch["color"],
  { hub: string; sub: string; leaf: string; stroke: string; badge: string; dot: string }
> = {
  violet: {
    hub: "#4c1d95",
    sub: "#6d28d9",
    leaf: "#8b5cf6",
    stroke: "#7c3aed",
    badge: "bg-violet-100 text-violet-900 border-violet-300",
    dot: "bg-violet-600",
  },
  emerald: {
    hub: "#064e3b",
    sub: "#047857",
    leaf: "#10b981",
    stroke: "#059669",
    badge: "bg-emerald-100 text-emerald-900 border-emerald-300",
    dot: "bg-emerald-600",
  },
  sky: {
    hub: "#0c4a6e",
    sub: "#0369a1",
    leaf: "#0ea5e9",
    stroke: "#0284c7",
    badge: "bg-sky-100 text-sky-900 border-sky-300",
    dot: "bg-sky-600",
  },
  amber: {
    hub: "#78350f",
    sub: "#b45309",
    leaf: "#d97706",
    stroke: "#b45309",
    badge: "bg-amber-100 text-amber-900 border-amber-300",
    dot: "bg-amber-600",
  },
  rose: {
    hub: "#881337",
    sub: "#be123c",
    leaf: "#e11d48",
    stroke: "#be123c",
    badge: "bg-rose-100 text-rose-900 border-rose-300",
    dot: "bg-rose-600",
  },
};

function wrapLines(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function activateOnKey(event: React.KeyboardEvent, action: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
}

export function MindMap({
  topic,
  bullets,
  material = "",
  apiKey = "",
}: {
  topic: string;
  bullets: string[];
  material?: string;
  apiKey?: string;
}) {
  const [mapData, setMapData] = useState<MindMapData | null>(null);
  const [history, setHistory] = useState<MindMapData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [mapVersion, setMapVersion] = useState(0);
  const [collapsedBranches, setCollapsedBranches] = useState<Record<number, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<{
    branch: string;
    subtopic?: string;
    text: string;
    color: MindMapBranch["color"];
  } | null>(null);

  async function fetchMindMap(expandBranch?: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mindmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          bullets,
          material,
          apiKey,
          expandBranch,
        }),
      });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error || "Could not generate mind map.");
      } else {
        if (expandBranch && mapData) {
          setHistory((prev) => [...prev, mapData]);
        }
        setMapData(json.data);
        setMapVersion((v) => v + 1);
        setSelectedNode(null);
        setZoom(1);
        if (!expandBranch) setCollapsedBranches({});
        if (scrollRef.current) {
          scrollRef.current.scrollLeft = 0;
          scrollRef.current.scrollTop = 0;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error generating mind map.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Resets the map when the topic changes, then loads the new one.
    /* eslint-disable react-hooks/set-state-in-effect */
    setMapData(null);
    setHistory([]);
    void fetchMindMap();
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic, material]);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="ws-surface flex flex-col items-center justify-center rounded-xl border-dashed px-6 py-10 text-center"
      >
        <Loader
          size="md"
          title="Building your concept map"
          subtitle="Expanding beyond the summary into mechanisms, key terms, and deeper connections."
          className="py-2 text-[var(--accent-ink)]"
        />
      </div>
    );
  }

  if (error || !mapData) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[var(--bad)]/25 bg-[var(--bad-wash)] p-5 text-sm text-[var(--bad)]"
      >
        <p className="font-semibold">Could not generate the Mind Map</p>
        <p className="mt-1 text-xs leading-relaxed">{error ?? "No data returned."}</p>
        <button
          type="button"
          onClick={() => void fetchMindMap()}
          className="ws-btn ws-btn-primary mt-3 min-h-9 px-4 py-2 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          Retry Mind Map
        </button>
      </div>
    );
  }

  const width = 1280;
  const height = 840;
  const cx = width / 2;
  const cy = height / 2;
  const branches = mapData.branches;

  const isSelected = (branch: string, subtopic?: string, text?: string) =>
    !!selectedNode &&
    selectedNode.branch === branch &&
    selectedNode.subtopic === subtopic &&
    (text === undefined || selectedNode.text === text);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="ws-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex shrink-0 items-center gap-1.5 rounded-md bg-[var(--ink)] px-2.5 py-1.5 font-bold uppercase tracking-wide text-[var(--ivory)]">
            <Sparkles className="h-3 w-3 text-[var(--accent-soft)]" aria-hidden />
            Mind Map
          </span>
          <span className="min-w-0 leading-relaxed text-[var(--muted)]">
            {mapData.examFocus || "Click any node to inspect details or expand a branch deeper."}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const prev = history[history.length - 1];
                setHistory((h) => h.slice(0, -1));
                setMapData(prev);
                setSelectedNode(null);
              }}
              className="ws-btn ws-btn-secondary min-h-9 px-3 py-1.5 font-semibold"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              Overview
            </button>
          )}
          <div className="flex items-center rounded-lg border border-[var(--line-strong)] bg-white">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
              className="flex h-9 w-9 items-center justify-center rounded-l-lg text-[var(--ink)] transition-colors hover:bg-[var(--accent-wash)]"
              title="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden />
            </button>
            <span className="w-12 text-center font-mono text-xs tabular-nums text-[var(--muted)]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))}
              className="flex h-9 w-9 items-center justify-center rounded-r-lg text-[var(--ink)] transition-colors hover:bg-[var(--accent-wash)]"
              title="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
          <button
            type="button"
            aria-label="Reset zoom"
            title="Reset zoom"
            onClick={() => setZoom(1)}
            className="ws-btn ws-btn-secondary min-h-9 px-2.5 py-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => void fetchMindMap()}
            className="ws-btn ws-btn-primary min-h-9 px-3.5 py-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            Regenerate
          </button>
        </div>
      </div>

      {/* Branch legend + collapse controls */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1">
        <span className="ws-label">Branches</span>
        {branches.map((branch, bIdx) => {
          const isCollapsed = !!collapsedBranches[bIdx];
          return (
            <span
              key={`legend-${bIdx}`}
              className="flex items-center gap-0.5 rounded-full border border-[var(--line)] bg-[var(--paper)] pl-2 pr-1 text-xs font-semibold text-[var(--ink)]"
            >
              <button
                type="button"
                onClick={() =>
                  setSelectedNode({
                    branch: branch.label,
                    text: `Main pillar: ${branch.label} (${branch.subtopics.map((s) => s.label).join(", ")})`,
                    color: branch.color,
                  })
                }
                className="flex items-center gap-1.5 py-1 transition-colors hover:text-[var(--accent-ink)]"
              >
                <span className={`h-2 w-2 rounded-full ${(PALETTE[branch.color] ?? PALETTE.violet).dot}`} aria-hidden />
                {branch.label}
              </button>
              <button
                type="button"
                onClick={() =>
                  setCollapsedBranches((prev) => ({ ...prev, [bIdx]: !prev[bIdx] }))
                }
                aria-expanded={!isCollapsed}
                aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${branch.label} branch`}
                title={`${isCollapsed ? "Expand" : "Collapse"} ${branch.label}`}
                className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--accent-wash)] hover:text-[var(--ink)]"
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                  aria-hidden
                />
              </button>
            </span>
          );
        })}
      </div>

      {/* Radial spider canvas */}
      <div
        ref={scrollRef}
        className="ws-surface overflow-auto rounded-xl p-2 shadow-inner"
        tabIndex={0}
        aria-label="Mind map canvas, scrollable"
      >
        <div style={{ width: `${width * zoom}px`, minWidth: "100%" }}>
          <svg
            key={mapVersion}
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label={`Mind map for ${mapData.center}`}
          >
            {branches.map((branch, bIdx) => {
              const colors = PALETTE[branch.color] ?? PALETTE.violet;
              const isCollapsed = !!collapsedBranches[bIdx];
              const baseAngle = (2 * Math.PI * bIdx) / branches.length - Math.PI * 0.78;
              const hubDist = 205;
              const hx = cx + hubDist * Math.cos(baseAngle);
              const hy = cy + hubDist * Math.sin(baseAngle);

              const subCount = branch.subtopics.length;
              const spread = Math.min(0.85, 0.36 * subCount);

              return (
                <g key={`branch-${bIdx}`}>
                  {/* Center -> Main Branch Hub curve */}
                  <path
                    className="mm-line"
                    pathLength={1}
                    style={{ animationDelay: `${bIdx * 70}ms` }}
                    d={`M ${cx} ${cy} Q ${(cx + hx) / 2} ${cy}, ${hx} ${hy}`}
                    fill="none"
                    stroke={colors.stroke}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeOpacity={0.75}
                  />

                  {!isCollapsed && branch.subtopics.map((sub, sIdx) => {
                    const offset =
                      subCount === 1 ? 0 : ((sIdx / (subCount - 1)) - 0.5) * spread;
                    const subAngle = baseAngle + offset;
                    const subDist = 155;
                    const sx = hx + subDist * Math.cos(subAngle);
                    const sy = hy + subDist * Math.sin(subAngle);

                    const leafCount = sub.details.length;
                    const leafSpread = Math.min(0.75, 0.25 * leafCount);

                    return (
                      <g key={`sub-${bIdx}-${sIdx}`}>
                        <path
                          className="mm-line"
                          pathLength={1}
                          style={{ animationDelay: `${140 + bIdx * 70 + sIdx * 50}ms` }}
                          d={`M ${hx} ${hy} Q ${(hx + sx) / 2} ${hy}, ${sx} ${sy}`}
                          fill="none"
                          stroke={colors.stroke}
                          strokeWidth={2.4}
                          strokeOpacity={0.65}
                        />

                        {sub.details.map((detail, dIdx) => {
                          const lOffset =
                            leafCount === 1 ? 0 : ((dIdx / (leafCount - 1)) - 0.5) * leafSpread;
                          const leafAngle = subAngle + lOffset;
                          const leafDist = 132;
                          const lx = Math.max(85, Math.min(width - 85, sx + leafDist * Math.cos(leafAngle)));
                          const ly = Math.max(32, Math.min(height - 32, sy + leafDist * Math.sin(leafAngle)));
                          const lines = wrapLines(detail, 20);
                          const boxH = 16 + lines.length * 12;
                          const selected = isSelected(branch.label, sub.label, detail);
                          const choose = () =>
                            setSelectedNode({
                              branch: branch.label,
                              subtopic: sub.label,
                              text: detail,
                              color: branch.color,
                            });

                          return (
                            <g key={`leaf-${bIdx}-${sIdx}-${dIdx}`}>
                              <path
                                className="mm-line"
                                pathLength={1}
                                style={{ animationDelay: `${260 + bIdx * 70 + sIdx * 50 + dIdx * 35}ms` }}
                                d={`M ${sx} ${sy} Q ${(sx + lx) / 2} ${sy}, ${lx} ${ly}`}
                                fill="none"
                                stroke={colors.stroke}
                                strokeWidth={1.5}
                                strokeOpacity={0.5}
                              />
                              <g
                                transform={`translate(${lx}, ${ly})`}
                                onClick={choose}
                                onKeyDown={(e) => activateOnKey(e, choose)}
                                tabIndex={0}
                                role="button"
                                aria-label={`${sub.label} detail: ${detail}`}
                                className="mm-node cursor-pointer outline-none transition-opacity hover:opacity-90"
                                style={{ animationDelay: `${260 + bIdx * 70 + sIdx * 50 + dIdx * 35}ms` }}
                              >
                                <rect
                                  className="mm-box"
                                  x={-76}
                                  y={-boxH / 2}
                                  width={152}
                                  height={boxH}
                                  rx={8}
                                  fill={colors.leaf}
                                  stroke={selected ? "#161511" : "#ffffff"}
                                  strokeWidth={selected ? 3 : 1.5}
                                />
                                {lines.map((line, lineIdx) => (
                                  <text
                                    key={lineIdx}
                                    y={(lineIdx - (lines.length - 1) / 2) * 11}
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                    fill="#ffffff"
                                    fontSize="9.5"
                                    fontWeight="600"
                                  >
                                    {line}
                                  </text>
                                ))}
                              </g>
                            </g>
                          );
                        })}

                        {/* Subtopic pill */}
                        <g
                          transform={`translate(${sx}, ${sy})`}
                          onClick={() =>
                            setSelectedNode({
                              branch: branch.label,
                              subtopic: sub.label,
                              text: `${sub.label}: ${sub.details.join(" • ")}`,
                              color: branch.color,
                            })
                          }
                          onKeyDown={(e) =>
                            activateOnKey(e, () =>
                              setSelectedNode({
                                branch: branch.label,
                                subtopic: sub.label,
                                text: `${sub.label}: ${sub.details.join(" • ")}`,
                                color: branch.color,
                              }),
                            )
                          }
                          tabIndex={0}
                          role="button"
                          aria-label={`${branch.label} subtopic: ${sub.label}`}
                          className="mm-node cursor-pointer outline-none transition-opacity hover:opacity-90"
                          style={{ animationDelay: `${200 + bIdx * 70 + sIdx * 50}ms` }}
                        >
                          <rect
                            className="mm-box"
                            x={-68}
                            y={-18}
                            width={136}
                            height={36}
                            rx={10}
                            fill={colors.sub}
                            stroke="#ffffff"
                            strokeWidth={2}
                          />
                          {wrapLines(sub.label, 18).map((line, lineIdx, arr) => (
                            <text
                              key={lineIdx}
                              y={(lineIdx - (arr.length - 1) / 2) * 11}
                              textAnchor="middle"
                              dominantBaseline="middle"
                              fill="#ffffff"
                              fontSize="10.5"
                              fontWeight="700"
                            >
                              {line}
                            </text>
                          ))}
                        </g>
                      </g>
                    );
                  })}

                  {/* Main Branch Hub pill */}
                  <g
                    transform={`translate(${hx}, ${hy})`}
                    onClick={() =>
                      setSelectedNode({
                        branch: branch.label,
                        text: `Main Pillar: ${branch.label} (${branch.subtopics.map((s) => s.label).join(", ")})`,
                        color: branch.color,
                      })
                    }
                    onKeyDown={(e) =>
                      activateOnKey(e, () =>
                        setSelectedNode({
                          branch: branch.label,
                          text: `Main Pillar: ${branch.label} (${branch.subtopics.map((s) => s.label).join(", ")})`,
                          color: branch.color,
                        }),
                      )
                    }
                    tabIndex={0}
                    role="button"
                    aria-label={`Main branch: ${branch.label}`}
                    className="mm-node cursor-pointer outline-none transition-opacity hover:opacity-90"
                    style={{ animationDelay: `${120 + bIdx * 70}ms` }}
                  >
                    <rect
                      className="mm-box"
                      x={-78}
                      y={-21}
                      width={156}
                      height={42}
                      rx={12}
                      fill={colors.hub}
                      stroke={isSelected(branch.label, undefined) ? "#161511" : "#ffffff"}
                      strokeWidth={isSelected(branch.label, undefined) ? 3 : 2.5}
                      strokeOpacity={isCollapsed ? 1 : 1}
                    />
                    {isCollapsed && (
                      <text
                        y={24}
                        textAnchor="middle"
                        fill={colors.stroke}
                        fontSize="9"
                        fontWeight="700"
                      >
                        +{branch.subtopics.length} sub-topics
                      </text>
                    )}
                    {wrapLines(branch.label, 18).map((line, lineIdx, arr) => (
                      <text
                        key={lineIdx}
                        y={(lineIdx - (arr.length - 1) / 2) * 12}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#ffffff"
                        fontSize="11.5"
                        fontWeight="800"
                      >
                        {line}
                      </text>
                    ))}
                  </g>
                </g>
              );
            })}

            {/* Center Core Topic Node */}
            <g
              transform={`translate(${cx}, ${cy})`}
              onClick={() => setSelectedNode(null)}
              onKeyDown={(e) => activateOnKey(e, () => setSelectedNode(null))}
              tabIndex={0}
              role="button"
              aria-label={`Center topic: ${mapData.center}`}
              className="mm-node cursor-pointer outline-none"
              style={{ animationDelay: "60ms" }}
            >
              <rect
                className="mm-box"
                x={-96}
                y={-28}
                width={192}
                height={56}
                rx={14}
                fill="#161511"
                stroke="#f4f0e7"
                strokeWidth={3}
              />
              {wrapLines(mapData.center, 20).map((line, lineIdx, arr) => (
                <text
                  key={lineIdx}
                  y={(lineIdx - (arr.length - 1) / 2) * 14}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#f4f0e7"
                  fontSize="13"
                  fontWeight="800"
                >
                  {line}
                </text>
              ))}
            </g>
          </svg>
        </div>
      </div>

      {/* Inspector and deep-dive bar */}
      <div className="ws-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 text-sm">
        {selectedNode ? (
          <>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    (PALETTE[selectedNode.color] ?? PALETTE.violet).badge
                  }`}
                >
                  {selectedNode.branch}
                </span>
                {selectedNode.subtopic && (
                  <span className="text-xs font-semibold text-[var(--muted)]">
                    → {selectedNode.subtopic}
                  </span>
                )}
              </div>
              <p className="font-medium leading-relaxed text-[var(--ink)]">{selectedNode.text}</p>
            </div>

            <button
              type="button"
              onClick={() => void fetchMindMap(selectedNode.subtopic || selectedNode.branch)}
              className="ws-btn ws-btn-primary min-h-10 shrink-0 px-4 py-2 text-xs"
            >
              Expand “{selectedNode.subtopic || selectedNode.branch}” deeper →
            </button>
          </>
        ) : (
          <p className="text-xs leading-relaxed text-[var(--muted)]">
            Click any colored hub, sub-topic, or leaf node to inspect its full detail and unlock{" "}
            <span className="font-semibold text-[var(--ink)]">Expand deeper</span> on that branch. Use the
            zoom controls above on small screens.
          </p>
        )}
      </div>
    </div>
  );
}
