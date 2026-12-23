"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

export type KineticSegment = { text: string; className?: string };
export type KineticLine = { text?: string; className?: string; parts?: KineticSegment[] };

/**
 * Editorial heading where each word rises inside a clipped line.
 * Words are real text, so screen readers and no-JS users get the full heading.
 */
export function KineticHeading({
  as: Tag = "h2",
  id,
  className = "",
  lines,
  delay = 0,
  stagger = 55,
  eager = false,
  lineClassName = "",
}: {
  as?: "h1" | "h2" | "h3";
  id?: string;
  className?: string;
  lines: KineticLine[];
  delay?: number;
  stagger?: number;
  eager?: boolean;
  lineClassName?: string;
}) {
  const ref = useRef<HTMLHeadingElement | null>(null);
  const [shown, setShown] = useState(eager);

  useEffect(() => {
    if (eager) return;
    const el = ref.current;
    if (!el) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [eager]);

  let wordIndex = 0;

  return (
    <Tag
      ref={ref}
      id={id}
      data-kinetic={shown ? "shown" : "hidden"}
      className={`kinetic ${className}`}
    >
      {lines.map((line, lineIndex) => {
        const parts = line.parts ?? [{ text: line.text ?? "", className: line.className }];
        return (
          <span key={lineIndex} className={`kinetic-line ${lineClassName}`}>
            {parts.flatMap((part, partIndex) =>
              part.text
                .split(/\s+/)
                .filter(Boolean)
                .map((word, wordInPart) => {
                  const index = wordIndex++;
                  return (
                    <span
                      key={`${partIndex}-${wordInPart}`}
                      className={`kinetic-word ${part.className ?? ""}`}
                      style={{ "--kw-delay": `${delay + index * stagger}ms` } as CSSProperties}
                    >
                      {word}
                      {"\u00A0"}
                    </span>
                  );
                }),
            )}
          </span>
        );
      })}
    </Tag>
  );
}
