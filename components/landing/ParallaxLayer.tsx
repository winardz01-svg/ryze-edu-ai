"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Subtle scroll parallax for desktop (1024px and wider). Mobile and
 * reduced-motion users get a still layer.
 */
export function ParallaxLayer({
  children,
  className = "",
  speed = 0.06,
  max = 24,
}: {
  children: ReactNode;
  className?: string;
  speed?: number;
  max?: number;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 1024px)");
    let raf = 0;

    const update = () => {
      raf = 0;
      if (reduce.matches || !desktop.matches) {
        inner.style.transform = "";
        return;
      }
      const rect = outer.getBoundingClientRect();
      const viewH = window.innerHeight || 1;
      const progress = (rect.top + rect.height / 2 - viewH / 2) / viewH;
      const offset = Math.max(-max, Math.min(max, progress * speed * viewH));
      inner.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    reduce.addEventListener?.("change", onScroll);
    desktop.addEventListener?.("change", onScroll);

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      reduce.removeEventListener?.("change", onScroll);
      desktop.removeEventListener?.("change", onScroll);
    };
  }, [speed, max]);

  return (
    <div ref={outerRef} className={className}>
      <div ref={innerRef} className="will-change-transform">
        {children}
      </div>
    </div>
  );
}
