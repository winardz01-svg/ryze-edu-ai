/** Removes reasoning blocks that some free models leak into their answer. */
export function clean(text: string): string {
  return text.replace(/<think(ing)?>[\s\S]*?<\/think(ing)?>/gi, "").trim();
}

/** Finds JSON even when it is wrapped in code fences or chatty text. */
export function extractJson(raw: string): unknown {
  const text = clean(raw)
    .replace(/```(?:json)?/gi, "")
    .trim();

  const candidates = [text];
  const spans = [
    ["[", "]"],
    ["{", "}"],
  ]
    .map(([open, close]) => ({
      start: text.indexOf(open),
      end: text.lastIndexOf(close),
    }))
    .filter(({ start, end }) => start !== -1 && end > start)
    // Try the outermost structure first.
    .sort((a, b) => a.start - b.start);

  for (const { start, end } of spans) {
    candidates.push(text.slice(start, end + 1));
  }

  for (const candidate of candidates) {
    for (const attempt of [candidate, candidate.replace(/,\s*([\]}])/g, "$1")]) {
      try {
        return JSON.parse(attempt);
      } catch {
        // Move on to the next candidate.
      }
    }
  }
  throw new Error("Model did not return valid JSON");
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Strips Markdown emphasis and headings that models add despite instructions. */
export function plain(text: string): string {
  return text.replace(/\*\*|__|^#+\s*/gm, "").trim();
}

/** Accepts either a bare array or an object such as {"questions": [...]}. */
export function asList(value: unknown, key: string): unknown[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value[key])) return value[key] as unknown[];
  throw new Error("Model returned JSON in the wrong shape");
}
