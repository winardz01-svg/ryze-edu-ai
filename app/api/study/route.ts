import { NextResponse } from "next/server";
import {
  EASIER_AFTER_MISSES,
  LEVELS,
  diagnoseSystem,
  exactlyCorrect,
  insufficientEvidence,
  isThinReasoning,
  neutralize,
  normalize,
  parseDiagnosis,
  shiftLevel,
} from "@/lib/ai/diagnose";
import { contextBlock, parseLearningContext } from "@/lib/ai/context";
import { asText, isRecord } from "@/lib/ai/json";
import { BUDGET_MS, runAgent } from "@/lib/ai/openrouter";
import { generateSingleAgent, generateStudyPack } from "@/lib/ai/study";
import { rejectIfLimited } from "@/lib/server/guard";
import { readJsonBody } from "@/lib/server/readBody";
import { ConfidenceSchema, StudyAgentSchema } from "@/lib/contracts";
import type { Diagnosis, DiagnoseResponse, Difficulty, NextDifficulty } from "@/lib/contracts";

// Must stay in this file: Next.js reads route config from the route module itself.
export const maxDuration = 60;

const MAX_INPUT_CHARS = 12_000;
const MAX_FIELD_CHARS = 1_500;

/*
 * The shared types now live in lib/contracts.ts. They are re-exported here so the frontend's
 * existing `import type { ... } from "./api/study/route"` keeps working unchanged.
 */
export type {
  AgentResult,
  AnswerSource,
  Audience,
  Diagnosis,
  DiagnoseResponse,
  DiagnosisStatus,
  Difficulty,
  LearningContext,
  Level,
  NextDifficulty,
  QuizQuestion,
  StudyPack,
  Summary,
  TutorQuestion,
} from "@/lib/contracts";

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

async function handleDiagnose(apiKey: string, body: Record<string, unknown>) {
  const material = asText(body.material);
  const question = asText(body.question);
  const studentAnswer = asText(body.studentAnswer);
  const correctAnswer = asText(body.correctAnswer);

  if (material.length < 3) return bad("material is required.");
  if (!question) return bad("question is required.");
  if (!studentAnswer) return bad("Write an answer first.");
  if (material.length > MAX_INPUT_CHARS) {
    return bad(`Keep notes under ${MAX_INPUT_CHARS.toLocaleString("en-US")} characters.`, 413);
  }
  if ([question, studentAnswer, correctAnswer].some((field) => field.length > MAX_FIELD_CHARS)) {
    return bad(`Keep each answer under ${MAX_FIELD_CHARS.toLocaleString("en-US")} characters.`, 413);
  }

  const difficulty = body.difficulty === undefined ? "medium" : body.difficulty;
  if (typeof difficulty !== "string" || !LEVELS.includes(difficulty as Difficulty)) {
    return bad('difficulty must be "easy", "medium" or "hard".');
  }

  // Default to the stricter "tutor" rules: free text must show real reasoning.
  const source = body.source === undefined ? "tutor" : body.source;
  if (source !== "quiz" && source !== "tutor") return bad('source must be "quiz" or "tutor".');

  const parsedContext = parseLearningContext(body.context);
  if (!parsedContext.ok) return bad(parsedContext.error);
  const context = parsedContext.context;

  // Optional. An unknown value is ignored rather than rejected, since it only adds context.
  const confidence = ConfidenceSchema.safeParse(body.confidence);

  const recentMisses =
    typeof body.recentMisses === "number" && Number.isFinite(body.recentMisses)
      ? Math.min(10, Math.max(0, Math.floor(body.recentMisses)))
      : 0;

  const respond = (diagnosis: Diagnosis, model: string) =>
    NextResponse.json({ diagnosis, model } satisfies DiagnoseResponse);

  // Safeguard 1: an exact match on a picked option is correct. No AI call needed.
  if (source === "quiz" && correctAnswer && normalize(studentAnswer) === normalize(correctAnswer)) {
    return respond(exactlyCorrect(), "rules");
  }

  // Safeguard 2: free-text guesses and one-word replies are never diagnosed.
  if (source === "tutor" && isThinReasoning(studentAnswer)) {
    return respond(insufficientEvidence(), "rules");
  }

  // Repeated misses make the next question easier. This is decided here, not by the model.
  const missDirection: NextDifficulty = recentMisses >= EASIER_AFTER_MISSES ? "easier" : "same";
  const level = difficulty as Difficulty;
  const system = diagnoseSystem(shiftLevel(level, missDirection), shiftLevel(level, "harder"), context);

  const user = [
    ...(contextBlock(context) ? [contextBlock(context)] : []),
    `<material>\n${neutralize(material)}\n</material>`,
    `<question>\n${neutralize(question)}\n</question>`,
    `<reference_answer>\n${correctAnswer ? neutralize(correctAnswer) : "(none given)"}\n</reference_answer>`,
    `<answer_type>${source === "quiz" ? "one multiple-choice option the student picked" : "free-text reasoning the student wrote"}</answer_type>`,
    ...(confidence.success ? [`<student_confidence>${confidence.data}</student_confidence>`] : []),
    `<student_answer>\n${neutralize(studentAnswer)}\n</student_answer>`,
  ].join("\n");

  const result = await runAgent(
    "diagnose",
    apiKey,
    system,
    user,
    // Pass the answer and source so quoted evidence is checked against the student's real words.
    (raw) => parseDiagnosis(raw, missDirection, { answer: studentAnswer, source }),
    0.2,
    Date.now() + BUDGET_MS,
  );

  if (!result.ok) return bad(`Diagnosis failed. ${result.error}`, 502);
  return respond(result.data, result.model);
}

/* ------------------------------------------------------------------ */
/* Study Pack mode (unchanged response shape)                          */
/* ------------------------------------------------------------------ */

async function handleStudy(apiKey: string, body: Record<string, unknown>) {
  const material = asText(body.material);

  if (material.length < 3) return bad("Enter a topic or paste some notes.");
  if (material.length > MAX_INPUT_CHARS) {
    return bad(`Keep notes under ${MAX_INPUT_CHARS.toLocaleString("en-US")} characters.`, 413);
  }

  const parsedContext = parseLearningContext(body.context);
  if (!parsedContext.ok) return bad(parsedContext.error);

  const deadline = Date.now() + BUDGET_MS;

  // Optional: run just one agent and return its result alone (live status and per-agent retry).
  if (body.agent !== undefined) {
    const agent = StudyAgentSchema.safeParse(body.agent);
    if (!agent.success) return bad('agent must be "summary", "tutor", "quiz" or "analogy".');
    return NextResponse.json(
      await generateSingleAgent(apiKey, agent.data, material, parsedContext.context, deadline),
    );
  }

  const pack = await generateStudyPack(apiKey, material, parsedContext.context, deadline);
  const { summary, tutor, quiz, analogy } = pack;

  if (!summary.ok && !tutor.ok && !quiz.ok && !analogy.ok) {
    return bad(`All four agents failed. ${summary.error}`, 502);
  }

  return NextResponse.json(pack);
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return bad("OPENROUTER_API_KEY is not set on the server.", 500);

  // Cheap checks first, before any model call is paid for.
  const limited = rejectIfLimited(request);
  if (limited) return limited;

  const read = await readJsonBody(request);
  if (!read.ok) return bad(read.error, read.status);
  const body = isRecord(read.value) ? read.value : {};

  // A missing mode means "study", so the existing frontend call keeps working.
  const mode = body.mode === undefined ? "study" : body.mode;
  if (mode === "diagnose") return handleDiagnose(apiKey, body);
  if (mode === "study") return handleStudy(apiKey, body);
  return bad('mode must be "study" or "diagnose".');
}
