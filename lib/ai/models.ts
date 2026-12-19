export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
export const TIMEOUTS_MS = [12_000, 10_000];

/**
 * Model chain for one agent: the first model is preferred, the second is the backup.
 * Override without a code change by setting MODEL_<AGENT> to a comma-separated list, for example
 *   MODEL_QUIZ="z-ai/glm-5.3:free,openrouter/free"
 * Free models come and go, so this is the first place to look when one agent starts failing.
 */
function chain(agent: string, defaults: string[]): string[] {
  const fromEnv = (process.env[`MODEL_${agent.toUpperCase()}`] ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  // Only the first TIMEOUTS_MS.length models are ever tried.
  return (fromEnv.length > 0 ? fromEnv : defaults).slice(0, TIMEOUTS_MS.length);
}

const DEFAULT_CHAIN = ["google/gemma-4-31b-it:free", "nvidia/nemotron-3.5-lightning:free"];

export const MODELS = {
  summary: chain("summary", DEFAULT_CHAIN),
  tutor: chain("tutor", DEFAULT_CHAIN),
  quiz: chain("quiz", DEFAULT_CHAIN),
  analogy: chain("analogy", DEFAULT_CHAIN),
  diagnose: chain("diagnose", DEFAULT_CHAIN),
};

export type AgentName = keyof typeof MODELS;
export type StudyAgent = Exclude<AgentName, "diagnose">;
