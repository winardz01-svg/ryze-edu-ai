import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, runAgent } from "../../../lib/ai/openrouter";
import { rejectIfLimited } from "../../../lib/server/guard";
import { readJsonBody } from "../../../lib/server/readBody";
import { isRecord } from "../../../lib/ai/json";

export const maxDuration = 60;

const MindMapSchema = z.object({
  center: z.string().min(1),
  examFocus: z.string().optional(),
  branches: z
    .array(
      z.object({
        label: z.string().min(1),
        color: z.enum(["violet", "emerald", "sky", "amber", "rose"]),
        subtopics: z
          .array(
            z.object({
              label: z.string().min(1),
              details: z.array(z.string().min(1)).min(1).max(3),
            }),
          )
          .min(2)
          .max(3),
      }),
    )
    .min(3)
    .max(5),
});

export type MindMapBranch = z.infer<typeof MindMapSchema>["branches"][number];
export type MindMapResult = z.infer<typeof MindMapSchema>;

const SYSTEM_PROMPT = `You are a curriculum tutor building a revision mind map.
Output ONLY a single raw JSON object (no markdown, no intro text, no trailing notes).

Schema:
{
  "center": "Short Topic Title",
  "examFocus": "One-sentence syllabus or exam connection",
  "branches": [
    {
      "label": "PILLAR NAME",
      "color": "violet" | "emerald" | "sky" | "amber" | "rose",
      "subtopics": [
        {
          "label": "Sub-concept",
          "details": ["Short fact or mechanism", "Contrast or example"]
        }
      ]
    }
  ]
}

Rules:
- 4 main branches with distinct colors ("violet", "emerald", "sky", "amber").
- 2 to 3 subtopics per branch, and 2 short details per subtopic.
- Go beyond the summary with accurate subject concepts, mechanisms, and exam links.
- Keep every string concise (2-7 words).`;

function extractJson(raw: string): MindMapResult {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("Model did not return valid mind map JSON.");
  }
  const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
  // Older responses may use ibFocus; map it to examFocus.
  if (isRecord(parsed) && typeof parsed.ibFocus === "string" && parsed.examFocus === undefined) {
    parsed.examFocus = parsed.ibFocus;
  }
  return MindMapSchema.parse(parsed);
}

function buildFallbackMap(topic: string, rawBullets: string[]): MindMapResult {
  const colors: MindMapBranch["color"][] = ["violet", "emerald", "sky", "amber"];
  const items = rawBullets.length > 0 ? rawBullets : [topic];

  const branches: MindMapBranch[] = items.slice(0, 4).map((b, idx) => {
    const clean = b.replace(/^Key concept:\s*/i, "").trim();
    const clauses = clean
      .split(/[,;—–-]|\b(?:where|which|giving|leading|through)\b/i)
      .map((s) => s.trim())
      .filter((s) => s.length > 4);

    const hubWords = clean.split(/\s+/).slice(0, 3).join(" ").toUpperCase();

    return {
      label: hubWords || `CONCEPT ${idx + 1}`,
      color: colors[idx % colors.length],
      subtopics: [
        {
          label: "Core Mechanism",
          details: [
            clauses[0]?.slice(0, 45) || clean.slice(0, 45),
            clauses[1]?.slice(0, 45) || "Identify key structural features",
          ],
        },
        {
          label: "Exam Link",
          details: [
            clauses[2]?.slice(0, 45) || "Explain cause and effect in exam answers",
            "Compare with related syllabus models",
          ],
        },
      ],
    };
  });

  while (branches.length < 3) {
    const idx = branches.length;
    branches.push({
      label: idx === 1 ? "EVIDENCE & DATA" : "EXAM FOCUS",
      color: colors[idx % colors.length],
      subtopics: [
        {
          label: "Key Evaluation",
          details: ["Outline supporting evidence", "State limitations of the model"],
        },
        {
          label: "Command Terms",
          details: ["Distinguish vs. Explain", "Link structure to function"],
        },
      ],
    });
  }

  return {
    center: topic.split(/\s+/).slice(0, 4).join(" "),
    examFocus: "Concept Breakdown — click any node to inspect or expand.",
    branches,
  };
}

export async function POST(request: Request) {
  // Cheap checks first, before any model call is paid for.
  const limited = rejectIfLimited(request);
  if (limited) return limited;
  const read = await readJsonBody(request);
  if (!read.ok) return NextResponse.json({ ok: false, error: read.error }, { status: read.status });
  const body = isRecord(read.value) ? read.value : null;
  const topic = typeof body?.topic === "string" ? body.topic.trim() : "";
  const material = typeof body?.material === "string" ? body.material.trim() : "";
  const rawBullets = Array.isArray(body?.bullets)
    ? body.bullets.filter((b: unknown): b is string => typeof b === "string")
    : [];
  const bullets = rawBullets.join("\n- ");
  const expandBranch = typeof body?.expandBranch === "string" ? body.expandBranch.trim() : "";

  const apiKey =
    (typeof body?.apiKey === "string" && body.apiKey.trim()) ||
    process.env.OPENROUTER_API_KEY ||
    "";

  if (!apiKey) {
    return NextResponse.json({ ok: false, error: "Missing OpenRouter API key." }, { status: 400 });
  }
  if (!topic && !material) {
    return NextResponse.json({ ok: false, error: "Missing study topic." }, { status: 400 });
  }

  const userPrompt = expandBranch
    ? `Expand "${expandBranch}" under topic "${topic}" into a mind map.\nContext:\n${(material || bullets).slice(0, 2500)}`
    : `Topic: ${topic}\nSummary:\n- ${bullets}\nNotes:\n${material.slice(0, 2500)}\nBuild a revision mind map expanding on these concepts.`;

  try {
    const result = await runAgent("summary", apiKey, SYSTEM_PROMPT, userPrompt, extractJson, 0.3);
    if (!result.ok) {
      return NextResponse.json({
        ok: true,
        data: buildFallbackMap(expandBranch || topic, rawBullets),
        model: "fallback-structured",
      });
    }
    return NextResponse.json({ ok: true, data: result.data, model: result.model });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 401 });
    }
    return NextResponse.json({
      ok: true,
      data: buildFallbackMap(expandBranch || topic, rawBullets),
      model: "fallback-structured",
    });
  }
}
