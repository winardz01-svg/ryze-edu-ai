/** Removes reasoning blocks that some free models leak into their answer. */
export function clean(text: string): string {
  let out = text.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, "");
  // An unclosed think block means the model hit the token limit while thinking.
  const open = out.search(/<think(?:ing)?>/i);
  if (open !== -1) out = out.slice(0, open);
  return out.trim();
}

/** Finds balanced JSON spans ({...} or [...]) while ignoring braces inside quoted strings. */
function balancedSpans(text: string): string[] {
  const spans: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const open = text[i];
    if (open !== "{" && open !== "[") continue;
    const stack: string[] = [open];
    let inString = false;
    let escaped = false;
    for (let j = i + 1; j < text.length; j++) {
      const ch = text[j];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === "{" || ch === "[") stack.push(ch);
      else if (ch === "}" || ch === "]") {
        const expected = ch === "}" ? "{" : "[";
        if (stack[stack.length - 1] !== expected) break;
        stack.pop();
        if (stack.length === 0) {
          spans.push(text.slice(i, j + 1));
          break;
        }
      }
    }
  }
  return spans;
}

/** Finds JSON even when it is wrapped in code fences, chatty text or reasoning prose. */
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
  // Balanced spans catch JSON surrounded by extra prose with stray brackets.
  candidates.push(...balancedSpans(text).reverse());

  const tried = new Set<string>();
  for (const candidate of candidates) {
    if (tried.has(candidate)) continue;
    tried.add(candidate);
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
