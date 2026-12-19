import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, runAgent } from "../../../lib/ai/openrouter";
import type { DiagnosisBreakdown } from "../../../components/MisconceptionReport";
import { rejectIfLimited } from "../../../lib/server/guard";
import { readJsonBody } from "../../../lib/server/readBody";
import { isRecord } from "../../../lib/ai/json";

export const maxDuration = 60;

const DiagnosisSchema = z.object({
  understands: z.array(z.string().min(1)).max(4),
  misunderstands: z.array(z.string().min(1)).max(4),
  evidence: z.array(z.string().min(1)).max(4),
  underlyingMisconception: z.string().min(1),
  followUpQuestion: z.string().optional(),
});

const SYSTEM_PROMPT = `You are an IB Diploma tutor diagnosing student reasoning.
Analyze the student's answer against the question and study context, and return ONLY raw JSON (no markdown fences, no extra text):

{
  "understands": ["Accurate idea or detail shown in response"],
  "misunderstands": ["Inaccurate claim, missing mechanism, or conflation"],
  "evidence": ["Short phrase or claim directly from the student's response"],
  "underlyingMisconception": "Core conceptual error driving the mistake",
  "followUpQuestion": "One focused follow-up question to test the fix"
}

Keep each bullet concise and specific to what the student actually wrote.`;

function parseDiagnosis(raw: string): DiagnosisBreakdown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("Model did not return valid diagnosis JSON.");
  }
  return DiagnosisSchema.parse(JSON.parse(cleaned.slice(start, end + 1)));
}

function buildFallbackDiagnosis(studentAnswer: string, question: string): DiagnosisBreakdown {
  const trimmed = studentAnswer.trim();
  return {
    understands: [
      "You attempted to connect structural or conceptual features to the prompt.",
    ],
    misunderstands: [
      "The explanation needs clearer causal links or complete supporting evidence for the prompt.",
    ],
    evidence: trimmed ? [trimmed.slice(0, 140)] : ["Empty or brief response"],
    underlyingMisconception:
      "Listing a feature or surface similarity without linking it to the underlying mechanism or causal evidence.",
    followUpQuestion: question
      ? `Re-explain your answer to "${question}" by stating both the observation and why it supports the conclusion.`
      : "Explain how your evidence directly proves the mechanism rather than just describing it.",
  };
}

export async function POST(request: Request) {
  // Cheap checks first, before any model call is paid for.
  const limited = rejectIfLimited(request);
  if (limited) return limited;
  const read = await readJsonBody(request);
  if (!read.ok) return NextResponse.json({ ok: false, error: read.error }, { status: read.status });
  const body = isRecord(read.value) ? read.value : null;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  const answer = typeof body?.answer === "string" ? body.answer.trim() : "";
  const context = typeof body?.context === "string" ? body.context.trim() : "";

  const apiKey =
    (typeof body?.apiKey === "string" && body.apiKey.trim()) ||
    process.env.OPENROUTER_API_KEY ||
    "";

  if (!apiKey) {
    return NextResponse.json({ ok: false, error: "Missing OpenRouter API key." }, { status: 400 });
  }
  if (!answer) {
    return NextResponse.json({ ok: false, error: "Please write an explanation first." }, { status: 400 });
  }

  const userPrompt = `Question / Prompt: ${question || "Concept check"}
Student Explanation: ${answer}
Study Context: ${context.slice(0, 2500)}`;

  try {
    const result = await runAgent("diagnose", apiKey, SYSTEM_PROMPT, userPrompt, parseDiagnosis, 0.3);
    if (!result.ok) {
      return NextResponse.json({
        ok: true,
        data: buildFallbackDiagnosis(answer, question),
        model: "fallback-diagnostic",
      });
    }
    return NextResponse.json({ ok: true, data: result.data, model: result.model });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 401 });
    }
    return NextResponse.json({
      ok: true,
      data: buildFallbackDiagnosis(answer, question),
      model: "fallback-diagnostic",
    });
  }
}
