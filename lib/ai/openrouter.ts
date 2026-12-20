import type { AgentResult } from "../contracts";
import { MAX_TOKENS, MODELS, OPENROUTER_URL, TIMEOUTS_MS, type AgentName } from "./models";

/** Server-only. The API key is passed in by the route and never leaves the server. */

export class AuthError extends Error {}

class RateLimitError extends Error {
  retryAfterMs: number;
  constructor(message: string, retryAfterMs: number) {
    super(message);
    this.retryAfterMs = retryAfterMs;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Total time one agent may spend across all models. Leaves headroom inside Vercel's 60s limit. */
export const BUDGET_MS = 50_000;
const MIN_ATTEMPT_MS = 1_500;

// Stagger starts slightly so parallel agents do not hit free endpoints at the same instant.
// Random jitter also avoids build-up across requests on a warm server.
async function stagger(): Promise<void> {
  const delay = Math.floor(Math.random() * 250);
  if (delay > 0) await sleep(delay);
}

type Msg = { content?: unknown; reasoning_content?: unknown; reasoning?: unknown } | undefined;

function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  return value
    .map((part) =>
      typeof part === "string"
        ? part
        : typeof (part as { text?: unknown })?.text === "string"
          ? (part as { text: string }).text
          : "",
    )
    .join("");
}

/** Removes closed <think> blocks. An unclosed block means the model ran out of tokens while thinking. */
function stripThinkBlocks(text: string): string {
  let out = text.replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, "");
  const open = out.search(/<think(?:ing)?>/i);
  if (open !== -1) out = out.slice(0, open);
  return out.trim();
}

function reasoningText(msg: Msg): string {
  const raw = textOf(msg?.reasoning_content ?? msg?.reasoning);
  if (!raw) return "";
  // Reasoning fields sometimes contain their own think tags; keep everything else as a fallback.
  return raw.replace(/<\/?think(?:ing)?>/gi, "").trim();
}

function messageText(msg: Msg): { content: string; reasoning: string } {
  return {
    content: stripThinkBlocks(textOf(msg?.content)),
    reasoning: reasoningText(msg),
  };
}

function retryDelayMs(response: Response): number {
  const header = response.headers.get("retry-after");
  const seconds = header ? Number(header) : NaN;
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(5_000, seconds * 1000);
  const reset = response.headers.get("x-ratelimit-reset");
  const resetSeconds = reset ? Number(reset) : NaN;
  if (Number.isFinite(resetSeconds) && resetSeconds > 0) {
    const wait = resetSeconds > 1_000 ? resetSeconds - Date.now() : resetSeconds * 1000;
    if (wait > 0) return Math.min(5_000, wait);
  }
  return 1_000;
}

async function callModel(
  apiKey: string,
  name: AgentName,
  model: string,
  system: string,
  user: string,
  timeoutMs: number,
  temperature: number,
): Promise<{ content: string; reasoning: string; finishReason?: string; model: string }> {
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
      max_tokens: MAX_TOKENS[name],
      stream: false,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (response.status === 401) {
    throw new AuthError("OpenRouter rejected the API key.");
  }

  const body = await response.json().catch(() => null);

  if (!response.ok || body?.error) {
    const code = Number(body?.error?.code ?? response.status);
    const status = Number.isFinite(code) && code > 0 ? code : response.status;
    if (status === 429) {
      throw new RateLimitError(
        "Free rate limit reached. Wait a minute; if it persists, today's quota may be used up.",
        retryDelayMs(response),
      );
    }
    throw new Error(body?.error?.message ?? `OpenRouter error ${status}`);
  }

  const choice = body?.choices?.[0];
  const msg: Msg = choice?.message;
  const { content, reasoning } = messageText(msg);
  return { content, reasoning, finishReason: choice?.finish_reason, model: body?.model ?? model };
}

/**
 * Never rejects, so one failed agent cannot sink the others.
 * `deadlineAt` is an absolute epoch time; the default leaves 10s of headroom inside Vercel's 60s limit.
 */
export async function runAgent<T>(
  name: AgentName,
  apiKey: string,
  system: string,
  user: string,
  parse: (raw: string) => T,
  temperature = 0.4,
  deadlineAt?: number,
): Promise<AgentResult<T>> {
  const deadline = deadlineAt ?? Date.now() + BUDGET_MS;
  await stagger();
  let lastError = "Unknown error";

  for (const [attempt, model] of MODELS[name].entries()) {
    const remaining = deadline - Date.now();
    if (remaining < MIN_ATTEMPT_MS) {
      lastError = "The model took too long to reply.";
      break;
    }
    const timeoutMs = Math.min(TIMEOUTS_MS[attempt] ?? TIMEOUTS_MS[TIMEOUTS_MS.length - 1], remaining);

    try {
      const reply = await callModel(apiKey, name, model, system, user, timeoutMs, temperature);

      if (!reply.content && !reply.reasoning) {
        throw new Error(
          reply.finishReason === "length"
            ? "Model ran out of tokens before answering."
            : "Model returned an empty reply.",
        );
      }

      // Some free reasoning models put the answer in content, others only in the reasoning field.
      let data: T;
      try {
        data = parse(reply.content);
      } catch (firstError) {
        if (!reply.reasoning || reply.reasoning === reply.content) throw firstError;
        data = parse(reply.reasoning);
      }
      return { ok: true, data, model: reply.model };
    } catch (error) {
      lastError =
        error instanceof Error && error.name === "TimeoutError"
          ? "The model took too long to reply."
          : error instanceof Error
            ? error.message
            : String(error);
      console.error(`[${name}] ${model} (try ${attempt + 1}): ${lastError}`);
      if (error instanceof AuthError) return { ok: false, error: lastError };

      if (error instanceof RateLimitError) {
        // Brief pause before the fallback model, never enough to blow the request deadline.
        const room = deadline - Date.now() - MIN_ATTEMPT_MS;
        const wait = Math.min(error.retryAfterMs, 2_000, Math.max(0, room));
        if (wait > 0) await sleep(wait);
      }
    }
  }

  return { ok: false, error: lastError };
}
