export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
/** Per-attempt time limits. The last model gets a shorter window so total work stays well under 60s. */
export const TIMEOUTS_MS = [12_000, 10_000, 8_000];

/** Output token cap per agent. Smaller caps mean faster replies and fewer rate-limit rejections on free models. */
export const MAX_TOKENS: Record<AgentName, number> = {
  summary: 2500,
  tutor: 2500,
  quiz: 3000,
  analogy: 1800,
  diagnose: 3500,
};

/**
 * Model chain for one agent: the first model is preferred, the next ones are fallbacks.
 * Override without a code change by setting MODEL_<AGENT> to a comma-separated list, for example
 *   MODEL_QUIZ="z-ai/glm-5.3:free,openrouter/free"
 * Free models come and go, so this is the first place to look when one agent starts failing.
 */
const AUTO_FALLBACK = "openrouter/free";

function chain(agent: string, defaults: string[]): string[] {
  const fromEnv = (process.env[`MODEL_${agent.toUpperCase()}`] ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const list = [...(fromEnv.length > 0 ? fromEnv : defaults)];
  // Always keep the auto free router as a last resort, even when env overrides list fewer models.
  if (!list.includes(AUTO_FALLBACK)) list.push(AUTO_FALLBACK);
  // Only the first TIMEOUTS_MS.length models are ever tried.
  return list.slice(0, TIMEOUTS_MS.length);
}

const DEFAULT_CHAIN = [
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "openrouter/free",
];

export const MODELS = {
  summary: chain("summary", DEFAULT_CHAIN),
  tutor: chain("tutor", DEFAULT_CHAIN),
  quiz: chain("quiz", DEFAULT_CHAIN),
  analogy: chain("analogy", DEFAULT_CHAIN),
  diagnose: chain("diagnose", DEFAULT_CHAIN),
};

export type AgentName = keyof typeof MODELS;
export type StudyAgent = Exclude<AgentName, "diagnose">;
