import { z } from "zod";

/**
 * Single source of truth for every data shape that crosses the API boundary.
 *
 * - The server uses these schemas to validate what the AI models return.
 * - The frontend gets the same types (re-exported from app/api/study/route.ts,
 *   so existing `import type { ... } from "./api/study/route"` lines keep working).
 * - The frontend can also call `StudyPackSchema.safeParse(data)` to validate a response
 *   instead of hand-written type guards.
 *
 * Change a shape HERE, never in two places. Add new fields as `.optional()` so older
 * clients and saved sessions keep working.
 */

/* ------------------------------------------------------------------ */
/* Study agent outputs                                                 */
/* ------------------------------------------------------------------ */

export const SummarySchema = z.object({
  title: z.string().min(1),
  bullets: z.array(z.string().min(1)).length(5),
});

export const TutorQuestionSchema = z.object({
  question: z.string().min(1),
  hint: z.string().min(1),
});
export const TutorQuestionsSchema = z.array(TutorQuestionSchema).length(3);

const optionsAreDistinct = (options: string[]) =>
  new Set(options.map((o) => o.toLowerCase())).size === options.length;

export const QuizQuestionSchema = z.object({
  question: z.string().min(1),
  options: z.array(z.string().min(1)).length(4).refine(optionsAreDistinct, "Options must be distinct"),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().min(1),
});
export const QuizQuestionsSchema = z.array(QuizQuestionSchema).length(3);

export const AnalogySchema = z.string().min(120);

/** The four study agents, in the order the UI shows them. */
export const StudyAgentSchema = z.enum(["summary", "tutor", "quiz", "analogy"]);

/** One agent's outcome: either its data (and which model produced it) or a readable error. */
export function agentResultSchema<T extends z.ZodType>(data: T) {
  return z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), data, model: z.string() }),
    z.object({ ok: z.literal(false), error: z.string() }),
  ]);
}

export type AgentResult<T> = { ok: true; data: T; model: string } | { ok: false; error: string };

export const StudyPackSchema = z.object({
  summary: agentResultSchema(SummarySchema),
  tutor: agentResultSchema(TutorQuestionsSchema),
  quiz: agentResultSchema(QuizQuestionsSchema),
  analogy: agentResultSchema(AnalogySchema),
  /** Stable id for progress tracking, e.g. "physics-hl:mechanics". Optional so older saved sessions still validate. */
  topicId: z.string().optional(),
  /** The student's own topic text, when they gave one. */
  topicLabel: z.string().optional(),
});

/* ------------------------------------------------------------------ */
/* Learning context (optional on every request)                        */
/* ------------------------------------------------------------------ */

export const LevelSchema = z.enum(["HL", "SL"]);
export const AudienceSchema = z.enum(["eli5", "high_school", "university"]);

/**
 * Who the student is and what they are studying. Send it as `context` on `mode: "study"` and
 * `mode: "diagnose"` requests. Every field is optional; send the same subject/level/topic strings
 * each time so `topicId` stays stable. Omit the whole object for the old behaviour.
 */
export const LearningContextSchema = z.object({
  subject: z.string().trim().min(1).max(60).optional(),
  level: LevelSchema.optional(),
  topicHint: z.string().trim().min(1).max(120).optional(),
  audience: AudienceSchema.optional(),
});

/* ------------------------------------------------------------------ */
/* Diagnosis                                                           */
/* ------------------------------------------------------------------ */

export const DifficultySchema = z.enum(["easy", "medium", "hard"]);
export const NextDifficultySchema = z.enum(["easier", "same", "harder"]);
export const DiagnosisStatusSchema = z.enum(["correct", "misconception_detected", "insufficient_evidence"]);
/** "quiz" = the student picked one multiple-choice option. "tutor" = the student wrote their own reasoning. */
export const AnswerSourceSchema = z.enum(["quiz", "tutor"]);
/** How sure the student said they were. Optional context for the diagnosis. */
export const ConfidenceSchema = z.enum(["unsure", "fairly", "sure"]);

export const DiagnosisSchema = z.object({
  /** True only when the answer was shown to be correct. An answer we could not judge is false. */
  isCorrect: z.boolean(),
  diagnosisStatus: DiagnosisStatusSchema,
  misconceptionLabel: z.string().nullable(),
  /** The student's own words (or the option they picked) that revealed the misconception. Optional so older saved data stays valid. */
  evidence: z.string().nullable().optional(),
  /** What the student already has right and what is off, as short phrases. Optional so older saved data stays valid. */
  understood: z.array(z.string()).optional(),
  misunderstood: z.array(z.string()).optional(),
  /** One guiding question that lets the student find the flaw themselves, without being told the answer. */
  socraticPrompt: z.string().nullable().optional(),
  reasoningExplanation: z.string().min(1),
  /** Null when there is nothing safe to target (correct fast path or insufficient evidence). */
  followUpQuestion: QuizQuestionSchema.nullable(),
  nextDifficulty: NextDifficultySchema,
});

/** Body of the response for `mode: "diagnose"`. `model` is "rules" when no AI call was needed. */
export const DiagnoseResponseSchema = z.object({
  diagnosis: DiagnosisSchema,
  model: z.string(),
});

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Summary = z.infer<typeof SummarySchema>;
export type TutorQuestion = z.infer<typeof TutorQuestionSchema>;
export type QuizQuestion = z.infer<typeof QuizQuestionSchema>;
export type StudyPack = z.infer<typeof StudyPackSchema>;
export type StudyAgentName = z.infer<typeof StudyAgentSchema>;
export type Level = z.infer<typeof LevelSchema>;
export type Audience = z.infer<typeof AudienceSchema>;
export type LearningContext = z.infer<typeof LearningContextSchema>;

export type Difficulty = z.infer<typeof DifficultySchema>;
export type NextDifficulty = z.infer<typeof NextDifficultySchema>;
export type DiagnosisStatus = z.infer<typeof DiagnosisStatusSchema>;
export type AnswerSource = z.infer<typeof AnswerSourceSchema>;
export type Confidence = z.infer<typeof ConfidenceSchema>;
export type Diagnosis = z.infer<typeof DiagnosisSchema>;
export type DiagnoseResponse = z.infer<typeof DiagnoseResponseSchema>;
