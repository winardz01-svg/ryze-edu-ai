import {
  AnalogySchema,
  QuizQuestionsSchema,
  SummarySchema,
  TutorQuestionsSchema,
  agentResultSchema,
  type LearningContext,
  type StudyAgentName,
  type StudyPack,
} from "../contracts";
import { deriveTopic } from "../ai/topic";

/*
 * Browser-side helpers for talking to /api/study.
 *
 * The four agents go out as four separate requests, so the UI can show each one finishing and can retry
 * just one that failed. Nothing here throws for a single agent: a failure comes back as { ok: false, error },
 * the same shape the server uses, so the page renders it exactly like a server-side failure.
 */

/** The order agents appear in the UI. */
export const AGENT_ORDER: readonly StudyAgentName[] = ["summary", "tutor", "quiz", "analogy"];

const RESULT_SCHEMAS = {
  summary: agentResultSchema(SummarySchema),
  tutor: agentResultSchema(TutorQuestionsSchema),
  quiz: agentResultSchema(QuizQuestionsSchema),
  analogy: agentResultSchema(AnalogySchema),
} as const;

export interface AgentOutcome {
  state: "done" | "failed";
  /** Milliseconds since the pack was requested. */
  ms: number;
}

type FetchLike = typeof fetch;

function errorText(data: unknown): string | null {
  if (typeof data === "object" && data !== null && "error" in data) {
    const { error } = data as { error: unknown };
    if (typeof error === "string" && error) return error;
  }
  return null;
}

/** Runs one agent. Never throws. */
export async function requestAgent<A extends StudyAgentName>(
  agent: A,
  material: string,
  context?: LearningContext,
  fetchImpl: FetchLike = fetch,
): Promise<StudyPack[A]> {
  const failed = (error: string) => ({ ok: false as const, error }) as StudyPack[A];

  try {
    const response = await fetchImpl("/api/study", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // `context` is left out of the request entirely when it is undefined.
      body: JSON.stringify({ mode: "study", agent, material, context }),
    });
    const data: unknown = await response.json().catch(() => null);

    if (!response.ok) return failed(errorText(data) ?? "The server did not respond properly. Try again.");

    const parsed = RESULT_SCHEMAS[agent].safeParse(data);
    return parsed.success
      ? (parsed.data as StudyPack[A])
      : failed("The server sent an unexpected response. Try again.");
  } catch {
    return failed("Could not reach the server. Check your connection and try again.");
  }
}

/**
 * Runs all four agents in parallel and reports each one as it finishes.
 * Throws only when EVERY agent failed (so the page shows one clear error, as before).
 */
export async function requestStudyPack(
  material: string,
  context: LearningContext | undefined,
  onAgentDone?: (agent: StudyAgentName, outcome: AgentOutcome) => void,
  fetchImpl: FetchLike = fetch,
): Promise<StudyPack> {
  const started = Date.now();

  const entries = await Promise.all(
    AGENT_ORDER.map(async (agent) => {
      const result = await requestAgent(agent, material, context, fetchImpl);
      onAgentDone?.(agent, { state: result.ok ? "done" : "failed", ms: Date.now() - started });
      return [agent, result] as const;
    }),
  );

  const errors = entries.flatMap(([, result]) => (result.ok ? [] : [result.error]));
  if (errors.length === entries.length) {
    // One shared cause (for example a missing API key) reads better on its own.
    throw new Error(errors.every((e) => e === errors[0]) ? errors[0] : `All four agents failed. ${errors[0]}`);
  }

  const agents = Object.fromEntries(entries) as Pick<StudyPack, StudyAgentName>;
  return { ...agents, ...deriveTopic(material, context) };
}
