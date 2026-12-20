import type { AgentResult, LearningContext, StudyPack } from "../contracts";
import { buildSystemPrompt, buildUserMessage } from "./context";
import type { StudyAgent } from "./models";
import { runAgent } from "./openrouter";
import { parseAnalogy, parseQuiz, parseSummary, parseTutor } from "./parsers";
import { deriveTopic } from "./topic";

export function runStudyAgent<T>(
  name: StudyAgent,
  apiKey: string,
  material: string,
  parse: (raw: string) => T,
  context?: LearningContext,
  deadlineAt?: number,
): Promise<AgentResult<T>> {
  return runAgent(
    name,
    apiKey,
    buildSystemPrompt(name, context),
    buildUserMessage(material, context),
    parse,
    0.4,
    deadlineAt,
  );
}

/**
 * Runs ONE study agent. The UI uses this to fire the four agents as separate requests (so each card can
 * report as it finishes) and to retry a single failed agent. Never rejects, like runAgent.
 */
export function generateSingleAgent(
  apiKey: string,
  agent: StudyAgent,
  material: string,
  context?: LearningContext,
  deadlineAt?: number,
): Promise<StudyPack[StudyAgent]> {
  switch (agent) {
    case "summary":
      return runStudyAgent("summary", apiKey, material, parseSummary, context, deadlineAt);
    case "tutor":
      return runStudyAgent("tutor", apiKey, material, parseTutor, context, deadlineAt);
    case "quiz":
      return runStudyAgent("quiz", apiKey, material, parseQuiz, context, deadlineAt);
    case "analogy":
      return runStudyAgent("analogy", apiKey, material, parseAnalogy, context, deadlineAt);
  }
}

/**
 * Runs the four study agents in parallel. Safe with Promise.all because runAgent never rejects:
 * a failed agent comes back as { ok: false, error } and the others are unaffected.
 */
export async function generateStudyPack(
  apiKey: string,
  material: string,
  context?: LearningContext,
  deadlineAt?: number,
): Promise<StudyPack> {
  // One shared deadline for all four agents, so the whole request returns before Vercel's timeout.
  const deadline = deadlineAt ?? Date.now() + 50_000;
  const [summary, tutor, quiz, analogy] = await Promise.all([
    runStudyAgent("summary", apiKey, material, parseSummary, context, deadline),
    runStudyAgent("tutor", apiKey, material, parseTutor, context, deadline),
    runStudyAgent("quiz", apiKey, material, parseQuiz, context, deadline),
    runStudyAgent("analogy", apiKey, material, parseAnalogy, context, deadline),
  ]);
  // Added to the pack so the frontend can track progress per topic without a second request.
  return { summary, tutor, quiz, analogy, ...deriveTopic(material, context) };
}
