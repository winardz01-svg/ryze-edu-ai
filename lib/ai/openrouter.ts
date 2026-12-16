import type { AgentResult } from "../contracts";
import { MODELS, OPENROUTER_URL, TIMEOUTS_MS, type AgentName } from "./models";

/** Server-only. The API key is passed in by the route and never leaves the server. */

export class AuthError extends Error {}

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
      "X-Title": "Study Council",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature,
      // Generous, because reasoning tokens count against this limit.
      max_tokens: 4000,
      reasoning: { effort: "low", exclude: true },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (response.status === 401) {
    throw new AuthError("OpenRouter rejected the API key.");
  }

  const body = await response.json().catch(() => null);

  // OpenRouter can report an upstream failure inside a 200 response.
  if (!response.ok || body?.error) {
    const status = body?.error?.code ?? response.status;
    if (status === 429) {
      throw new Error("Free rate limit reached. Wait a minute; if it persists, today's quota may be used up.");
    }
    throw new Error(body?.error?.message ?? `OpenRouter error ${status}`);
  }

  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Model returned an empty reply");
  }
  return { content, model: body.model ?? model };
}

/** Never rejects, so one failed agent cannot sink the others. Tries the backup model if the first fails. */
export async function runAgent<T>(
  name: AgentName,
  apiKey: string,
  system: string,
  user: string,
  parse: (raw: string) => T,
  temperature = 0.4,
): Promise<AgentResult<T>> {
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
      console.error(`[${name}] ${model}: ${lastError}`);
      if (error instanceof AuthError) break;
    }
  }

  return { ok: false, error: lastError };
}
