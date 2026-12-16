export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
// One try per model. Both together stay under maxDuration.
export const TIMEOUTS_MS = [32_000, 24_000];

// First model is the preferred one, second is the backup.
export const MODELS = {
  summary: ["google/gemma-4-31b-it:free", "openrouter/free"],
  tutor: ["nvidia/nemotron-3-ultra-550b-a55b:free", "openrouter/free"],
  // Muse Ember's free period is announced to end on 15 December 2026.
  quiz: ["meta/muse-ember-1.1:free", "openrouter/free"],
  analogy: ["openrouter/free", "google/gemma-4-31b-it:free"],
  // Diagnosis needs the strongest reasoner, so it gets the biggest free model.
  diagnose: ["nvidia/nemotron-3-ultra-550b-a55b:free", "openrouter/free"],
};

export type AgentName = keyof typeof MODELS;
export type StudyAgent = Exclude<AgentName, "diagnose">;
