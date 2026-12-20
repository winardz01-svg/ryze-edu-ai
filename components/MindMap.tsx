"use client";

import { useEffect, useState } from "react";
import Loader from "@/components/kokonutui/loader";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2";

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
  { hub: string; sub: string; leaf: string; stroke: string; badge: string }
> = {
  violet: {
    hub: "#5b21b6",
    sub: "#7c3aed",
    leaf: "#a855f7",
    stroke: "#8b5cf6",
    badge: "bg-violet-100 text-violet-800 border-violet-300",
  },
  emerald: {
    hub: "#065f46",
    sub: "#059669",
    leaf: "#10b981",
    stroke: "#10b981",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
  sky: {
    hub: "#075985",
    sub: "#0284c7",
    leaf: "#0ea5e9",
    stroke: "#0ea5e9",
    badge: "bg-sky-100 text-sky-800 border-sky-300",
  },
  amber: {
    hub: "#92400e",
    sub: "#d97706",
    leaf: "#f59e0b",
    stroke: "#f59e0b",
    badge: "bg-amber-100 text-amber-900 border-amber-300",
  },
  rose: {
    hub: "#9f1239",
    sub: "#e11d48",
    leaf: "#f43f5e",
    stroke: "#f43f5e",
    badge: "bg-rose-100 text-rose-800 border-rose-300",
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
        setSelectedNode(null);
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
  }, [topic]);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center rounded-2xl border border-violet-200/70 bg-gradient-to-br from-violet-50/70 via-white to-fuchsia-50/60 px-6 py-8 text-center"
      >
        <Loader
          size="md"
          title="Building your concept map"
          subtitle="Expanding beyond the summary into mechanisms, key terms, and deeper connections."
          className="py-2 text-violet-700"
        />
      </div>
    );
  }

  if (error || !mapData) {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-900">
        <p className="font-semibold">Could not generate the Mind Map</p>
        <p className="mt-1 text-xs text-rose-700">{error ?? "No data returned."}</p>
        <button
          type="button"
          onClick={() => void fetchMindMap()}
          className={`mt-3 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-800 ${FOCUS}`}
        >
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

  return (
    <div className="space-y-4">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-3 text-xs shadow-sm backdrop-blur">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-lg bg-gradient-to-r from-violet-700 to-fuchsia-600 px-2.5 py-1 font-bold uppercase tracking-wider text-white shadow-sm">
            Mind Map
          </span>
          <span className="min-w-0 leading-relaxed text-slate-600">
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
              className={`min-h-8 rounded-full border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 transition hover:bg-slate-50 ${FOCUS}`}
            >
              ← Back to Overview
            </button>
          )}
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
            className={`min-h-8 min-w-8 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-700 transition hover:bg-violet-50 ${FOCUS}`}
            title="Zoom out"
          >
            −
          </button>
          <span className="w-11 text-center font-mono text-slate-600">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))}
            className={`min-h-8 min-w-8 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-700 transition hover:bg-violet-50 ${FOCUS}`}
            title="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => void fetchMindMap()}
            className={`ml-1 min-h-8 rounded-full bg-violet-700 px-3.5 py-1.5 font-semibold text-white shadow-sm transition hover:bg-violet-600 ${FOCUS}`}
          >
            Regenerate
          </button>
        </div>
      </div>

      {/* Multi-level radial spider canvas */}
      <div className="overflow-auto rounded-2xl border border-slate-200/80 bg-white p-2 shadow-inner">
        <div style={{ width: `${width * zoom}px`, minWidth: "100%" }}>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label={`Mind map for ${mapData.center}`}
          >
            {/* Branches, Subtopics, and Leaf Nodes */}
            {branches.map((branch, bIdx) => {
              const colors = PALETTE[branch.color] ?? PALETTE.violet;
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
                    d={`M ${cx} ${cy} Q ${(cx + hx) / 2} ${cy}, ${hx} ${hy}`}
                    fill="none"
                    stroke={colors.stroke}
                    strokeWidth={4}
                    strokeLinecap="round"
                  />

                  {branch.subtopics.map((sub, sIdx) => {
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
                        {/* Hub -> Subtopic curve */}
                        <path
                          d={`M ${hx} ${hy} Q ${(hx + sx) / 2} ${hy}, ${sx} ${sy}`}
                          fill="none"
                          stroke={colors.stroke}
                          strokeWidth={2.4}
                        />

                        {/* Subtopic -> Leaf detail nodes */}
                        {sub.details.map((detail, dIdx) => {
                          const lOffset =
                            leafCount === 1 ? 0 : ((dIdx / (leafCount - 1)) - 0.5) * leafSpread;
                          const leafAngle = subAngle + lOffset;
                          const leafDist = 132;
                          const lx = Math.max(85, Math.min(width - 85, sx + leafDist * Math.cos(leafAngle)));
                          const ly = Math.max(32, Math.min(height - 32, sy + leafDist * Math.sin(leafAngle)));
                          const lines = wrapLines(detail, 20);
                          const boxH = 16 + lines.length * 12;

                          return (
                            <g key={`leaf-${bIdx}-${sIdx}-${dIdx}`}>
                              <path
                                d={`M ${sx} ${sy} Q ${(sx + lx) / 2} ${sy}, ${lx} ${ly}`}
                                fill="none"
                                stroke={colors.stroke}
                                strokeWidth={1.5}
                                strokeOpacity={0.85}
                              />
                              <g
                                transform={`translate(${lx}, ${ly})`}
                                onClick={() =>
                                  setSelectedNode({
                                    branch: branch.label,
                                    subtopic: sub.label,
                                    text: detail,
                                    color: branch.color,
                                  })
                                }
                                className="cursor-pointer transition-opacity hover:opacity-90"
                              >
                                <rect
                                  x={-76}
                                  y={-boxH / 2}
                                  width={152}
                                  height={boxH}
                                  rx={9}
                                  fill={colors.leaf}
                                  stroke="#ffffff"
                                  strokeWidth={1.5}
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
                          className="cursor-pointer transition-opacity hover:opacity-90"
                        >
                          <rect
                            x={-68}
                            y={-18}
                            width={136}
                            height={36}
                            rx={11}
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
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  >
                    <rect
                      x={-78}
                      y={-21}
                      width={156}
                      height={42}
                      rx={12}
                      fill={colors.hub}
                      stroke="#ffffff"
                      strokeWidth={2.5}
                    />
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
            <g transform={`translate(${cx}, ${cy})`}>
              <rect
                x={-96}
                y={-28}
                width={192}
                height={56}
                rx={16}
                fill="#0f172a"
                stroke="#ffffff"
                strokeWidth={3}
              />
              {wrapLines(mapData.center, 20).map((line, lineIdx, arr) => (
                <text
                  key={lineIdx}
                  y={(lineIdx - (arr.length - 1) / 2) * 14}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#ffffff"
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

      {/* Interactive Inspector & Deep-Dive Expand Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/85 p-4 text-sm shadow-sm">
        {selectedNode ? (
          <>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${PALETTE[selectedNode.color].badge}`}
                >
                  {selectedNode.branch}
                </span>
                {selectedNode.subtopic && (
                  <span className="text-xs font-semibold text-slate-500">
                    → {selectedNode.subtopic}
                  </span>
                )}
              </div>
              <p className="font-medium text-slate-900">{selectedNode.text}</p>
            </div>

            <button
              type="button"
              onClick={() =>
                void fetchMindMap(selectedNode.subtopic || selectedNode.branch)
              }
              className={`shrink-0 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-700 ${FOCUS}`}
            >
              Expand “{selectedNode.subtopic || selectedNode.branch}” Deeper →
            </button>
          </>
        ) : (
          <p className="text-xs text-slate-600">
            Click any colored hub, sub-topic, or leaf node to inspect its full detail and unlock{" "}
            <span className="font-semibold text-slate-900">Expand Deeper</span> on that branch.
          </p>
        )}
      </div>
    </div>
  );
}
