import {
  AnalogySchema,
  QuizQuestionSchema,
  QuizQuestionsSchema,
  SummarySchema,
  TutorQuestionsSchema,
  type QuizQuestion,
  type Summary,
  type TutorQuestion,
} from "../contracts";
import { asList, asText, clean, extractJson, isRecord } from "./json";
import { validate } from "./validate";

/*
 * Models are messy, so each parser has two steps:
 *   1. Normalize: be forgiving about wrapping, types and extra items (same rules as before).
 *   2. Validate: the schema in lib/contracts.ts is the final gate for what the UI receives.
 */

export function parseSummary(raw: string): Summary {
  const json = extractJson(raw);
  const bullets = asList(json, "bullets").map(asText).filter(Boolean).slice(0, 5);
  const title = isRecord(json) ? asText(json.title) : "";
  return validate(SummarySchema, { title: title || "Study summary", bullets }, "Summary had fewer than 5 bullets");
}

export function parseTutor(raw: string): TutorQuestion[] {
  const questions = asList(extractJson(raw), "questions")
    .filter(isRecord)
    .map((q) => ({ question: asText(q.question), hint: asText(q.hint) }))
    .filter((q) => q.question && q.hint)
    .slice(0, 3);
  return validate(TutorQuestionsSchema, questions, "Tutor returned fewer than 3 questions");
}

/** Validates one multiple-choice question. Returns null when anything is off. */
export function toQuizQuestion(item: unknown): QuizQuestion | null {
  if (!isRecord(item) || !Array.isArray(item.options)) return null;

  const rawIndex = item.correctIndex ?? item.answer ?? item.correctAnswer;
  let index = NaN;
  if (typeof rawIndex === "number") index = rawIndex;
  else if (typeof rawIndex === "string") {
    const trimmed = rawIndex.trim();
    // Models sometimes send the index as "2", or as a letter such as "B" / "b)".
    if (/^\d+$/.test(trimmed)) index = Number(trimmed);
    else if (/^[a-dA-D]\)?$/.test(trimmed)) index = trimmed.toUpperCase().charCodeAt(0) - 65;
  }
  const candidate = {
    question: asText(item.question),
    options: item.options.map((o) => String(o).trim()).filter(Boolean),
    correctIndex: index,
    explanation: asText(item.explanation) || "No explanation was provided.",
  };

  const result = QuizQuestionSchema.safeParse(candidate);
  return result.success ? result.data : null;
}

export function parseQuiz(raw: string): QuizQuestion[] {
  const questions = asList(extractJson(raw), "questions")
    .map(toQuizQuestion)
    .filter((q): q is QuizQuestion => q !== null)
    .slice(0, 3);
  return validate(QuizQuestionsSchema, questions, "Quiz had fewer than 3 usable questions");
}

export function parseAnalogy(raw: string): string {
  const text = clean(raw).replace(/\*\*|^#+\s*/gm, "");
  // Rejects one-word replies such as a safety classifier's verdict.
  return validate(AnalogySchema, text, "Analogy reply was too short");
}
