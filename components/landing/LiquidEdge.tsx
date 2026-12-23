/**
 * Soft liquid edge between two landing sections.
 * The fill should match the background of the section below.
 */
export function LiquidEdge({ fill = "var(--ivory)", className = "" }: { fill?: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none w-full overflow-hidden leading-none ${className}`}>
      <svg
        viewBox="0 0 1440 90"
        preserveAspectRatio="none"
        className="liquid-svg -ml-[2%] block h-10 w-[104%] sm:h-16 lg:h-20"
      >
        <path
          className="liquid-wave liquid-wave-slow"
          d="M0,62 C260,24 480,90 760,58 C1030,28 1230,78 1440,54 L1440,90 L0,90 Z"
          fill={fill}
          opacity="0.5"
        />
        <path
          className="liquid-wave"
          d="M0,50 C240,92 440,10 720,40 C1000,70 1220,12 1440,44 L1440,90 L0,90 Z"
          fill={fill}
        />
      </svg>
    </div>
  );
}
