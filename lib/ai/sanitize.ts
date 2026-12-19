/**
 * Strips our own delimiter tags from untrusted text so it cannot close a block early.
 *
 * Every piece of student-written text that goes into a prompt (notes, questions, answers) passes through
 * here. The tag list must match the tags the prompt builders use.
 */
export function neutralize(text: string): string {
  return text.replace(/<\s*\/?\s*(material|question|reference_answer|student_answer|answer_type|student_confidence|learning_context)\s*>/gi, "");
}
