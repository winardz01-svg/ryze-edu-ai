export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
export const TIMEOUTS_MS = [18_000, 18_000];

export const MODELS = {
  summary: ["z-ai/glm-5.3:free", "openrouter/free"],
  tutor: ["z-ai/glm-5.3:free", "openrouter/free"],
  quiz: ["z-ai/glm-5.3:free", "openrouter/free"],
  analogy: ["z-ai/glm-5.3:free", "openrouter/free"],
  diagnose: ["z-ai/glm-5.3:free", "openrouter/free"],
};

export type AgentName = keyof typeof MODELS;
export type StudyAgent = Exclude<AgentName, "diagnose">;
