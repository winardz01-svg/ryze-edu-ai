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

const RATE_LIMIT_MESSAGE = "Free model rate limit reached. Wait about a minute and try again.";
const DAILY_QUOTA_MESSAGE = "Today's free model quota is used up. Try again later.";
const UNREACHABLE_MESSAGE = "Could not reach the AI service right now. Try again in a moment.";
const TIMEOUT_MESSAGE = "The model took too long to reply. Try again.";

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

/** Turns provider/HTTP failures into plain messages a student can understand. */
function httpErrorMessage(status: number, providerMessage: string): string {
  const text = providerMessage.toLowerCase();

  if (
    status === 429 ||
    text.includes("rate limit") ||
    text.includes("rate-limit") ||
    text.includes("too many requests")
  ) {
    const daily = /day|daily|per-day|quota|exhaust/.test(text);
    return daily ? DAILY_QUOTA_MESSAGE : RATE_LIMIT_MESSAGE;
  }
  if (status === 402 || text.includes("insufficient credit") || text.includes("no credits")) {
    return "OpenRouter has no credits for this model. Use a free model or add credits.";
  }
  if (status === 401 || text.includes("invalid api key") || text.includes("unauthorized")) {
    return "OpenRouter rejected the API key. Check OPENROUTER_API_KEY on the server.";
  }
  if (
    status === 403 ||
    text.includes("not available") ||
    text.includes("no endpoints") ||
    text.includes("model not found") ||
    text.includes("does not exist")
  ) {
    return "This model is not available right now. Try again later.";
  }
  if (status >= 500) {
    return "OpenRouter is having trouble right now. Try again in a moment.";
  }
  if (providerMessage.trim()) return providerMessage.trim().slice(0, 180);
  return `OpenRouter rejected the request (${status}). Try again.`;
}

function isTimeoutError(error: Error): boolean {
  return error.name === "TimeoutError" || error.name === "AbortError";
}

function isNetworkError(error: Error): boolean {
  return /fetch failed|network|econn|enotfound|etimedout|eai_again|socket|terminated|undici/i.test(
    error.message,
  );
}

function friendlyError(error: unknown): string {
  if (error instanceof RateLimitError || error instanceof AuthError) return error.message;
  if (error instanceof Error) {
    if (isTimeoutError(error)) return TIMEOUT_MESSAGE;
    if (isNetworkError(error)) return UNREACHABLE_MESSAGE;
    return error.message;
  }
  return String(error);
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
  let response: Response;
  try {
    response = await fetch(OPENROUTER_URL, {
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
  } catch (error) {
    if (error instanceof Error) {
      if (isTimeoutError(error)) throw new Error(TIMEOUT_MESSAGE);
      if (isNetworkError(error)) throw new Error(UNREACHABLE_MESSAGE);
    }
    throw error;
  }

  if (response.status === 401) {
    throw new AuthError("OpenRouter rejected the API key. Check OPENROUTER_API_KEY on the server.");
  }

  const body = await response.json().catch(() => null);

  if (!response.ok || body?.error) {
    const code = Number(body?.error?.code ?? response.status);
    const status = Number.isFinite(code) && code > 0 ? code : response.status;
    const providerMessage =
      typeof body?.error?.message === "string" ? body.error.message : "";
    const message = httpErrorMessage(status, providerMessage);
    if (status === 429 || message === RATE_LIMIT_MESSAGE || message === DAILY_QUOTA_MESSAGE) {
      throw new RateLimitError(message, retryDelayMs(response));
    }
    if (status === 401) throw new AuthError(message);
    throw new Error(message);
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
  // Only JSON agents may fall back to chain-of-thought reasoning. Analogy must be real prose content.
  const allowReasoning = name !== "analogy";
  await stagger();
  let lastError = "Unknown error";
  let lastRateLimit: string | null = null;

  for (const [attempt, model] of MODELS[name].entries()) {
    const remaining = deadline - Date.now();
    if (remaining < MIN_ATTEMPT_MS) {
      lastError = TIMEOUT_MESSAGE;
      break;
    }
    const timeoutMs = Math.min(TIMEOUTS_MS[attempt] ?? TIMEOUTS_MS[TIMEOUTS_MS.length - 1], remaining);

    try {
      const reply = await callModel(apiKey, name, model, system, user, timeoutMs, temperature);

      const usableReasoning = allowReasoning && reply.reasoning && reply.reasoning !== reply.content;
      if (!reply.content && !usableReasoning) {
        throw new Error(
          reply.finishReason === "length"
            ? "Model ran out of tokens before answering. Try again."
            : name === "analogy"
              ? "The analogy model returned an empty reply. Try again."
              : "Model returned an empty reply. Try again.",
        );
      }

      // Some free JSON models put the answer in content, others only in the reasoning field.
      let data: T;
      try {
        data = parse(reply.content);
      } catch (firstError) {
        if (
          !allowReasoning ||
          !reply.reasoning ||
          reply.reasoning === reply.content ||
          !/[\[{]/.test(reply.reasoning)
        ) {
          throw firstError;
        }
        data = parse(reply.reasoning);
      }
      return { ok: true, data, model: reply.model };
    } catch (error) {
      lastError = friendlyError(error);
      if (error instanceof RateLimitError) lastRateLimit = lastError;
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

  // If any model hit a quota/rate limit, report that as the main cause instead of a later timeout.
  return { ok: false, error: lastRateLimit ?? lastError };
}
