/**
 * Exam command terms, used to steer question style and depth.
 *
 * IMPORTANT: the meanings below are our own short paraphrases, not official exam-board wording,
 * and the exact list and definitions differ between subjects and syllabus versions. Check the
 * terms against the current subject guide before showing them to students as official.
 *
 * `depth` is our own 3-step scale for choosing which terms to mention in a prompt:
 *   1 = recall, 2 = describe / apply, 3 = reason / evaluate.
 * It is NOT an official assessment-objective level.
 */

export type Depth = 1 | 2 | 3;

export interface CommandTerm {
  term: string;
  depth: Depth;
  /** Short paraphrase of what the term asks for. */
  meaning: string;
}

/** Ordered most-useful-first inside each depth, so `termsForDepths` can take the first few. */
export const COMMAND_TERMS: readonly CommandTerm[] = [
  { term: "State", depth: 1, meaning: "give a specific fact, name or value, with no explanation" },
  { term: "Define", depth: 1, meaning: "say precisely what a term means" },
  { term: "Identify", depth: 1, meaning: "pick out or name the correct item" },
  { term: "List", depth: 1, meaning: "give a series of short items, with no explanation" },

  { term: "Describe", depth: 2, meaning: "give a detailed account of features or of how something happens, without giving reasons" },
  { term: "Outline", depth: 2, meaning: "give the main points briefly" },
  { term: "Calculate", depth: 2, meaning: "work out a numerical answer and show the working" },
  { term: "Distinguish", depth: 2, meaning: "say what makes two or more things different" },
  { term: "Apply", depth: 2, meaning: "use an idea or rule in a given situation" },
  { term: "Determine", depth: 2, meaning: "reach the one correct answer from the given data or reasoning" },
  { term: "Sketch", depth: 2, meaning: "draw a simple, correctly shaped diagram or graph with key features labelled" },

  { term: "Explain", depth: 3, meaning: "give reasons or causes: how and why" },
  { term: "Compare", depth: 3, meaning: "give similarities and differences, referring to both throughout" },
  { term: "Analyse", depth: 3, meaning: "break something into parts to show how they relate and what pattern or trend results" },
  { term: "Evaluate", depth: 3, meaning: "judge strengths and limitations and reach a supported conclusion" },
  { term: "Discuss", depth: 3, meaning: "weigh several arguments or factors fairly, supported by evidence" },
  { term: "Justify", depth: 3, meaning: "give valid reasons or evidence for an answer or conclusion" },
  { term: "Predict", depth: 3, meaning: "say what will happen, based on reasoning rather than a guess" },
  { term: "Suggest", depth: 3, meaning: "propose a reasonable idea or explanation when there is no single exact answer" },
  { term: "Deduce", depth: 3, meaning: "reach a conclusion logically from the given information" },
  { term: "To what extent", depth: 3, meaning: "weigh up how far a claim holds and reach a conclusion" },
];

/** The first `perDepth` terms from each requested depth, in depth order. */
export function termsForDepths(depths: readonly Depth[], perDepth: number): CommandTerm[] {
  return depths.flatMap((depth) => COMMAND_TERMS.filter((t) => t.depth === depth).slice(0, perDepth));
}

/** One line per term, ready to paste into a prompt. */
export function formatTerms(terms: readonly CommandTerm[]): string {
  return terms.map((t) => `- ${t.term}: ${t.meaning}`).join("\n");
}

// Longest first, so "To what extent" is tried before any shorter term could match.
const BY_LENGTH = [...COMMAND_TERMS].sort((a, b) => b.term.length - a.term.length);

/**
 * Finds the command term a question starts with, or null. Leading numbering such as "1." is ignored.
 * Only looks at the start of the question, which is where exam questions put the term.
 */
export function detectCommandTerm(question: string): CommandTerm | null {
  const text = question.replace(/^[^\p{L}]+/u, "").toLowerCase();
  return (
    BY_LENGTH.find(({ term }) => {
      const t = term.toLowerCase();
      return text.startsWith(t) && !/^\p{L}/u.test(text.slice(t.length));
    }) ?? null
  );
}
