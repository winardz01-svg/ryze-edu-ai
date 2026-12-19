import type { StudyPack } from "./contracts";

/** Turns a study pack into Markdown notes a student can keep. Failed agents are noted, not dropped silently. */
export function packToMarkdown(pack: StudyPack, topic: string): string {
  const out: string[] = [`# ${topic.trim() || "Study pack"}`, "", "_Made with Study Council. AI can be wrong, so check important facts against your notes._", ""];

  out.push("## Summary", "");
  if (pack.summary.ok) pack.summary.data.bullets.forEach((b) => out.push(`- ${b}`));
  else out.push(`_This section could not be generated: ${pack.summary.error}_`);

  out.push("", "## Tutor questions", "");
  if (pack.tutor.ok) {
    pack.tutor.data.forEach((q, i) => out.push(`${i + 1}. **${q.question}**`, `   _Hint: ${q.hint}_`));
  } else out.push(`_This section could not be generated: ${pack.tutor.error}_`);

  out.push("", "## Quiz", "");
  if (pack.quiz.ok) {
    pack.quiz.data.forEach((q, i) => {
      out.push(`### Question ${i + 1}`, "", q.question, "");
      q.options.forEach((o, j) => out.push(`- ${String.fromCharCode(65 + j)}. ${o}`));
      out.push("", `**Answer: ${String.fromCharCode(65 + q.correctIndex)}.** ${q.explanation}`, "");
    });
  } else out.push(`_This section could not be generated: ${pack.quiz.error}_`, "");

  out.push("## Analogy", "");
  out.push(pack.analogy.ok ? pack.analogy.data : `_This section could not be generated: ${pack.analogy.error}_`);

  return `${out.join("\n").trimEnd()}\n`;
}
