import type { LearningContext } from "../contracts";

/**
 * Stable topic identity, so progress can be tracked per topic.
 *
 * The id is built from what the student chose (subject, level, topic), with no model call.
 * It does not depend on the AI-written summary title, which changes on every generation.
 *
 *   { subject: "Physics", level: "HL", topicHint: "Mechanics" }  ->  "physics-hl:mechanics"
 *   no context, notes only                                       ->  "general:notes-1a2b3c4d"
 */

export interface TopicIdentity {
  topicId: string;
  /** The student's own topic text, when they gave one. The UI can show this instead of the summary title. */
  topicLabel?: string;
}

/** Lower-case letters and digits (any script) joined by single dashes. */
export function slugify(text: string, max = 40): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

/** FNV-1a, 32-bit. Small and dependency-free; used only to name notes, never for security. */
export function hashText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Case, spacing and punctuation do not change the hash, so re-pasting the same notes gives the same id. */
function normalizeForHash(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function deriveTopic(material: string, context?: LearningContext): TopicIdentity {
  const scope = [slugify(context?.subject ?? "") || "general", context?.level?.toLowerCase()]
    .filter(Boolean)
    .join("-");
  const topic = slugify(context?.topicHint ?? "") || `notes-${hashText(normalizeForHash(material))}`;

  const identity: TopicIdentity = { topicId: `${scope}:${topic}` };
  if (context?.topicHint) identity.topicLabel = context.topicHint;
  return identity;
}
