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
): Promise<AgentResult<T>> {
  return runAgent(name, apiKey, buildSystemPrompt(name, context), buildUserMessage(material, context), parse);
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
): Promise<StudyPack[StudyAgent]> {
  switch (agent) {
    case "summary":
      return runStudyAgent("summary", apiKey, material, parseSummary, context);
    case "tutor":
      return runStudyAgent("tutor", apiKey, material, parseTutor, context);
    case "quiz":
      return runStudyAgent("quiz", apiKey, material, parseQuiz, context);
    case "analogy":
      return runStudyAgent("analogy", apiKey, material, parseAnalogy, context);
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
): Promise<StudyPack> {
  const [summary, tutor, quiz, analogy] = await Promise.all([
    runStudyAgent("summary", apiKey, material, parseSummary, context),
    runStudyAgent("tutor", apiKey, material, parseTutor, context),
    runStudyAgent("quiz", apiKey, material, parseQuiz, context),
    runStudyAgent("analogy", apiKey, material, parseAnalogy, context),
  ]);
  // Added to the pack so the frontend can track progress per topic without a second request.
  return { summary, tutor, quiz, analogy, ...deriveTopic(material, context) };
}
