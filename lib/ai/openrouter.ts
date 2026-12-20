import type { AgentResult } from "../contracts";
import { MODELS, OPENROUTER_URL, TIMEOUTS_MS, type AgentName } from "./models";

/** Server-only. The API key is passed in by the route and never leaves the server. */

export class AuthError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Stagger call starts slightly so free endpoints aren't hit all at the exact same moment,
// while still letting all four agents run in parallel inside Vercel's 60s limit.
let nextStart = 0;

async function stagger(gapMs = 250): Promise<void> {
  const now = Date.now();
  const startAt = Math.max(now, nextStart);
  nextStart = startAt + gapMs;
  if (startAt > now) await sleep(startAt - now);
}

type Msg = { content?: unknown; reasoning_content?: unknown; reasoning?: unknown } | undefined;

function messageText(msg: Msg, allowReasoning: boolean): string {
  const c = msg?.content;
  let text =
    typeof c === "string"
      ? c
      : Array.isArray(c)
        ? c
            .map((p) =>
              typeof p === "string"
                ? p
                : typeof (p as { text?: unknown })?.text === "string"
                  ? (p as { text: string }).text
                  : "",
            )
            .join("")
        : "";
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  if (text || !allowReasoning) return text;
  const r = msg?.reasoning_content ?? msg?.reasoning;
  return typeof r === "string" && r.includes("{") ? r.trim() : "";
}

async function callModel(
  apiKey: string,
  model: string,
  system: string,
  user: string,
  timeoutMs: number,
  temperature: number,
  allowReasoning: boolean,
): Promise<{ content: string; model: string }> {
  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "X-Title": "TraceLearn",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature,
      max_tokens: 8000,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (response.status === 401) {
    throw new AuthError("OpenRouter rejected the API key.");
  }

  const body = await response.json().catch(() => null);

  if (!response.ok || body?.error) {
    const status = body?.error?.code ?? response.status;
    if (status === 429) {
      throw new Error("Free rate limit reached. Wait a minute; if it persists, today's quota may be used up.");
    }
    throw new Error(body?.error?.message ?? `OpenRouter error ${status}`);
  }

  const msg = body?.choices?.[0]?.message;
  const content = messageText(msg, allowReasoning);

  if (!content.trim()) {
    const reason = body?.choices?.[0]?.finish_reason;
    throw new Error(
      reason === "length"
        ? "Model ran out of tokens before answering."
        : "Model returned an empty reply.",
    );
  }

  return { content, model: body.model ?? model };
}

/** Never rejects, so one failed agent cannot sink the others. */
export async function runAgent<T>(
  name: AgentName,
  apiKey: string,
  system: string,
  user: string,
  parse: (raw: string) => T,
  temperature = 0.4,
): Promise<AgentResult<T>> {
  await stagger();
  let lastError = "Unknown error";

  for (const [attempt, model] of MODELS[name].entries()) {
    try {
      const reply = await callModel(
        apiKey,
        model,
        system,
        user,
        TIMEOUTS_MS[attempt],
        temperature,
        name !== "analogy",
      );
      return { ok: true, data: parse(reply.content), model: reply.model };
    } catch (error) {
      lastError =
        error instanceof Error && error.name === "TimeoutError"
          ? "The model took too long to reply."
          : error instanceof Error
            ? error.message
            : String(error);
      console.error(`[${name}] ${model} (try ${attempt + 1}): ${lastError}`);
      if (error instanceof AuthError) return { ok: false, error: lastError };
      if (lastError.includes("Free rate limit reached")) {
        await sleep(300);
      }
    }
  }

  return { ok: false, error: lastError };
}
