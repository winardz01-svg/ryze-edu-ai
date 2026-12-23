interface BranchData {
  label: string;
  tag: string;
  x: number;
  y: number;
  subtopics: { label: string; details: [string, string] }[];
}

const BRANCHES: BranchData[] = [
  {
    label: "INERTIA",
    tag: "First law",
    x: 24,
    y: 24,
    subtopics: [
      { label: "Constant velocity", details: ["Zero resultant force", "Rest or steady motion"] },
      { label: "Inertia", details: ["Resists change in motion", "Mass is the measure"] },
    ],
  },
  {
    label: "F = MA",
    tag: "Second law",
    x: 646,
    y: 24,
    subtopics: [
      { label: "Resultant force", details: ["Rate of change of momentum", "Constant mass: F = ma"] },
      { label: "Acceleration", details: ["Proportional to force", "Inversely proportional to mass"] },
    ],
  },
  {
    label: "ACTION–REACTION",
    tag: "Third law",
    x: 24,
    y: 436,
    subtopics: [
      { label: "Two different objects", details: ["A on B, and B on A", "Same type of force"] },
      { label: "Not a balancing pair", details: ["Weight acts on the book", "Normal force acts on the book"] },
    ],
  },
  {
    label: "FORCES AS VECTORS",
    tag: "Representation",
    x: 646,
    y: 436,
    subtopics: [
      { label: "Resultant", details: ["Add forces as vectors", "Zero means equilibrium"] },
      { label: "Free-body diagram", details: ["Only forces on one object", "Apply F = ma per direction"] },
    ],
  },
];

const CONNECTORS = [
  "M 420 300 C 380 292 362 268 352 224",
  "M 580 300 C 620 292 638 268 648 224",
  "M 420 360 C 380 368 362 392 352 436",
  "M 580 360 C 620 368 638 392 648 436",
];

const SANS = "var(--font-geist-sans), Arial, sans-serif";
const MONO = "var(--font-geist-mono), ui-monospace, monospace";

/**
 * Static preview of the app's radial Mind Map, built from the same sample study pack
 * the workspace ships with. The live map is generated per topic in /app.
 */
export function MindMapPreview() {
  return (
    <figure className="w-full max-w-full min-w-0 border border-[var(--line)] bg-[var(--paper)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-5 py-3">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[var(--muted)]">
          Mind Map / Newton&apos;s laws of motion
        </span>
        <span className="border border-[var(--line)] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
          Preview · 4 branches
        </span>
      </div>

      <div className="overflow-x-auto p-3 sm:p-5">
        <svg
          viewBox="0 0 1000 660"
          role="img"
          aria-label="Mind map preview for Newton's laws of motion, with branches for inertia, F = ma, action–reaction and forces as vectors."
          className="h-auto w-full min-w-[760px]"
        >
          {CONNECTORS.map((d, i) => (
            <path
              key={d}
              className="draw-line"
              pathLength={1}
              d={d}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.75"
              strokeLinecap="round"
              style={{ animationDelay: `${120 + i * 90}ms` }}
            />
          ))}
          {[
            [352, 224],
            [648, 224],
            [352, 436],
            [648, 436],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3" fill="var(--accent)" />
          ))}

          {BRANCHES.map((branch, bIdx) => {
            const { x, y } = branch;
            return (
              <g key={branch.label} className="mm-node" style={{ animationDelay: `${260 + bIdx * 90}ms` }}>
                <rect x={x} y={y} width="330" height="200" fill="var(--paper)" stroke="rgba(22,21,17,0.22)" strokeWidth="1" />
                <rect x={x} y={y} width="330" height="3" fill="var(--ink)" />
                <text
                  x={x + 20}
                  y={y + 31}
                  fill="var(--ink)"
                  fontFamily={SANS}
                  fontSize="13.5"
                  fontWeight="700"
                  letterSpacing="0.8"
                >
                  {branch.label}
                </text>
                <text
                  x={x + 20}
                  y={y + 47}
                  fill="var(--accent-ink)"
                  fontFamily={MONO}
                  fontSize="9.5"
                  letterSpacing="1.4"
                >
                  {branch.tag.toUpperCase()}
                </text>
                <line x1={x + 20} y1={y + 59} x2={x + 310} y2={y + 59} stroke="rgba(22,21,17,0.14)" strokeWidth="1" />

                {branch.subtopics.map((sub, idx) => {
                  const top = y + (idx === 0 ? 82 : 141);
                  return (
                    <g key={sub.label}>
                      <rect x={x + 20} y={top - 11} width="4" height="4" fill="var(--accent)" />
                      <text x={x + 31} y={top} fill="var(--ink)" fontFamily={SANS} fontSize="12.5" fontWeight="600">
                        {sub.label}
                      </text>
                      {sub.details.map((detail, dIdx) => (
                        <text
                          key={detail}
                          x={x + 31}
                          y={top + 17 + dIdx * 14}
                          fill="var(--muted)"
                          fontFamily={SANS}
                          fontSize="10.5"
                        >
                          {detail}
                        </text>
                      ))}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Centre topic */}
          <g className="mm-node" style={{ animationDelay: "60ms" }}>
            <rect x="386" y="296" width="228" height="68" fill="var(--ink)" />
            <rect x="386" y="296" width="228" height="3" fill="var(--accent)" />
            <text x="500" y="323" textAnchor="middle" fill="var(--ivory)" fontFamily={SANS} fontSize="15" fontWeight="600">
              Newton&apos;s laws
            </text>
            <text x="500" y="344" textAnchor="middle" fill="var(--ivory)" fontFamily={SANS} fontSize="15" fontWeight="600">
              of motion
            </text>
          </g>
        </svg>
      </div>

      <figcaption className="border-t border-[var(--line)] px-5 py-3 font-mono text-[10px] uppercase leading-relaxed tracking-[0.14em] text-[var(--muted)]">
        Built from the sample study pack. Scroll sideways on a small screen. In the app, click a node to inspect it or expand a branch deeper.
      </figcaption>
    </figure>
  );
}
