/**
 * Offline self-check for the sample pack and the Markdown export.
 * Run:  npx tsx scripts/check-extras.ts
 */
import assert from "node:assert/strict";
import { StudyPackSchema, type StudyPack } from "../lib/contracts";
import { parseLearningContext } from "../lib/ai/context";
import { deriveTopic } from "../lib/ai/topic";
import { packToMarkdown } from "../lib/exportMarkdown";
import { SAMPLE_CONTEXT, SAMPLE_MATERIAL, SAMPLE_PACK } from "../lib/samplePack";

const failures: string[] = [];
function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ok    ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${e instanceof Error ? e.message : String(e)}`);
  }
}

console.log("Sample pack");
check("is a complete, valid study pack", () => {
  const result = StudyPackSchema.safeParse(SAMPLE_PACK);
  assert.ok(result.success, result.success ? "" : JSON.stringify(result.error.issues));
  assert.ok(SAMPLE_PACK.summary.ok && SAMPLE_PACK.tutor.ok && SAMPLE_PACK.quiz.ok && SAMPLE_PACK.analogy.ok);
});
check("quiz answer keys point at the right options (guards against a shifted index)", () => {
  assert.ok(SAMPLE_PACK.quiz.ok);
  const [q1, q2, q3] = SAMPLE_PACK.quiz.data;
  assert.match(q1.options[q1.correctIndex], /book on the Earth and the pull of the Earth on the book/);
  assert.equal(q2.options[q2.correctIndex], "Zero");
  assert.equal(q3.options[q3.correctIndex], "The 2 kg mass accelerates twice as much");
});
check("its context is accepted by the server unchanged, and its topicId is what the server would make", () => {
  assert.deepEqual(parseLearningContext(SAMPLE_CONTEXT), { ok: true, context: SAMPLE_CONTEXT });
  const derived = deriveTopic(SAMPLE_MATERIAL, SAMPLE_CONTEXT);
  assert.equal(SAMPLE_PACK.topicId, derived.topicId);
  assert.equal(SAMPLE_PACK.topicLabel, derived.topicLabel);
});

console.log("Markdown export");
check("includes every section, with lettered options and the answer key", () => {
  const md = packToMarkdown(SAMPLE_PACK, "Mechanics");
  const at = (s: string) => md.indexOf(s);
  assert.ok(md.startsWith("# Mechanics\n"));
  assert.ok(at("## Summary") < at("## Tutor questions") && at("## Tutor questions") < at("## Quiz") && at("## Quiz") < at("## Analogy"));
  assert.ok(SAMPLE_PACK.summary.ok && SAMPLE_PACK.summary.data.bullets.every((b) => md.includes(`- ${b}`)));
  assert.ok(md.includes("- A. The weight of the book") && md.includes("- D. The weight of the book and the push"));
  assert.ok(md.includes("**Answer: B.**") && md.includes("**Answer: C.**"));
  assert.ok(md.includes("shopping cart") && md.endsWith("\n") && !md.endsWith("\n\n"));
});
check("a failed agent is noted instead of silently dropped", () => {
  const pack: StudyPack = { ...SAMPLE_PACK, quiz: { ok: false, error: "Quiz had fewer than 3 usable questions" } };
  const md = packToMarkdown(pack, "Mechanics");
  assert.ok(md.includes("_This section could not be generated: Quiz had fewer than 3 usable questions_"));
  assert.ok(md.includes("## Analogy") && md.includes("## Summary"));
});
check("an empty topic falls back to a title", () => assert.ok(packToMarkdown(SAMPLE_PACK, "  ").startsWith("# Study pack\n")));

console.log(failures.length ? `\n${failures.length} check(s) FAILED` : "\nAll checks passed.");
if (failures.length) process.exitCode = 1;
