"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Restrained typewriter reveal for AI-generated prose.
 * The full text is always in the accessibility tree, the layout is reserved so
 * nothing shifts while typing, and a button lets the user skip to the full answer.
 */
export function TypewriterText({ text, className = "" }: { text: string; className?: string }) {
  const [count, setCount] = useState<number | null>(0);
  const [done, setDone] = useState(false);
  const rafRef = useRef(0);

  const finish = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    setCount(null);
    setDone(true);
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (reduced || text.length === 0) {
      setCount(null);
      setDone(true);
      return;
    }
    const totalMs = Math.min(1400, Math.max(500, text.length * 9));
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / totalMs);
      setCount(Math.ceil(t * text.length));
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setCount(null);
        setDone(true);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [text]);

  const typing = !done && count !== null;

  return (
    <div>
      <span className="sr-only">{text}</span>
      <span className="relative block" aria-hidden="true">
        <span className={`invisible block ${className}`}>{text}</span>
        <span className={`absolute inset-0 block ${className}`}>
          {typing ? text.slice(0, count ?? 0) : text}
          {typing && <span className="tw-caret" />}
        </span>
      </span>
      {typing && (
        <button
          type="button"
          onClick={finish}
          className="ws-btn ws-btn-secondary mt-3 min-h-8 px-3 py-1 text-xs"
        >
          Show full answer
        </button>
      )}
    </div>
  );
}
