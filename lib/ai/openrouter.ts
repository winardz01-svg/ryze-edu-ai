import type { AgentResult } from "../contracts";
import { MODELS, OPENROUTER_URL, TIMEOUTS_MS, type AgentName } from "./models";

/** Server-only. The API key is passed in by the route and never leaves the server. */

export class AuthError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Serialize calls slightly so free endpoints aren't hit all at the exact same moment.
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(fn: () => Promise<T>, gapMs = 900): Promise<T> {
  const run = queue.then(async () => {
    const result = await fn();
    await sleep(gapMs);
    return result;
  });
  queue = run.catch(() => {});
  return run;
}

async function callModel(
  apiKey: string,
  model: string,
  system: string,
  user: string,
  timeoutMs: number,
  temperature: number,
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
  const content =
    typeof msg?.content === "string" && msg.content.trim()
      ? msg.content
      : typeof msg?.reasoning_content === "string" && msg.reasoning_content.trim()
        ? msg.reasoning_content
        : typeof msg?.reasoning === "string" && msg.reasoning.trim()
          ? msg.reasoning
          : "";

  if (!content.trim()) {
    throw new Error("Model returned an empty reply.");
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
  return enqueue(async () => {
    let lastError = "Unknown error";

    for (const [attempt, model] of MODELS[name].entries()) {
      try {
        const reply = await callModel(apiKey, model, system, user, TIMEOUTS_MS[attempt], temperature);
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
          await sleep(1500);
        }
      }
    }

    return { ok: false, error: lastError };
  });
}
