export type EnergyLevel = "low" | "steady" | "high";
export type StressLevel = "calm" | "moderate" | "stretched";
export type OverwhelmLevel = "manageable" | "heavy" | "loaded";
export type MoodTag = "focused" | "tired" | "anxious" | "curious" | "neutral";
export type SessionDuration = 15 | 25 | 40;
export type SessionStatus = "scheduled" | "in_progress" | "paused" | "completed" | "rescheduled";
// Legacy category values stay valid so data saved in localStorage keeps loading.
export type WorkCategory = "IA" | "EE" | "TOK" | "CAS" | "Assignment" | "Test" | "Exam" | "Project" | "Essay" | "Activity";

export interface CheckInEntry {
  id: string;
  createdAt: string;
  energy: EnergyLevel;
  stress: StressLevel;
  overwhelm: OverwhelmLevel;
  mood: MoodTag;
  availableMinutes: number;
  recommendedMinutes: SessionDuration;
  suggestionNote: string;
}

export interface ReflectionEntry {
  id: string;
  createdAt: string;
  subject: string;
  understood: string;
  struggledWith: string;
  nextGoal: string;
}

export interface StudySessionItem {
  id: string;
  title: string;
  subject: string;
  category: WorkCategory;
  durationMinutes: SessionDuration;
  breakMinutes: number;
  status: SessionStatus;
  scheduledFor?: string;
  completedAt?: string;
}

export interface SurvivalTask {
  id: string;
  title: string;
  subject: string;
  category: WorkCategory;
  dueDate: string; // YYYY-MM-DD
  estimatedMinutes: number;
  steps: string[];
  completed: boolean;
}

export interface WellbeingSnapshot {
  checkIns: CheckInEntry[];
  reflections: ReflectionEntry[];
  sessions: StudySessionItem[];
  tasks: SurvivalTask[];
}

const STORAGE_KEY = "tracelearn.wellbeing.v1";

export const EMPTY_WELLBEING_SNAPSHOT: WellbeingSnapshot = {
  checkIns: [],
  reflections: [],
  sessions: [],
  tasks: [],
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function loadWellbeingSnapshot(): WellbeingSnapshot {
  if (!canUseStorage()) return EMPTY_WELLBEING_SNAPSHOT;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_WELLBEING_SNAPSHOT;
    const parsed = JSON.parse(raw) as Partial<WellbeingSnapshot>;
    return {
      checkIns: Array.isArray(parsed.checkIns) ? parsed.checkIns : [],
      reflections: Array.isArray(parsed.reflections) ? parsed.reflections : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
  } catch {
    return EMPTY_WELLBEING_SNAPSHOT;
  }
}

export function saveWellbeingSnapshot(snapshot: WellbeingSnapshot): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function recommendStudyPlan(params: {
  energy: EnergyLevel;
  stress: StressLevel;
  overwhelm: OverwhelmLevel;
  availableMinutes: number;
}): { minutes: SessionDuration; breakMinutes: number; note: string } {
  const { energy, stress, overwhelm, availableMinutes } = params;

  if (overwhelm === "loaded" || stress === "stretched" || energy === "low" || availableMinutes <= 20) {
    return {
      minutes: 15,
      breakMinutes: 5,
      note: "Keep scope small: pick one concrete micro-step, take a 5-minute reset afterward, and leave heavy review for a calmer slot.",
    };
  }

  if (energy === "high" && stress === "calm" && overwhelm === "manageable" && availableMinutes >= 45) {
    return {
      minutes: 40,
      breakMinutes: 10,
      note: "Good window for deeper problem sets, essay outlining, or Mind Map synthesis with a 10-minute step-away break.",
    };
  }

  return {
    minutes: 25,
    breakMinutes: 5,
    note: "A focused 25-minute block with a 5-minute break balances steady progress without crowding your day.",
  };
}

export function prioritizeSurvivalTasks(tasks: SurvivalTask[], nowMs?: number): SurvivalTask[] {
  const now = typeof nowMs === "number" ? nowMs : 0;
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    const dueA = a.dueDate ? new Date(`${a.dueDate}T23:59:59`).getTime() : Number.MAX_SAFE_INTEGER;
    const dueB = b.dueDate ? new Date(`${b.dueDate}T23:59:59`).getTime() : Number.MAX_SAFE_INTEGER;
    const daysA = Math.max(0.5, (dueA - now) / (1000 * 60 * 60 * 24));
    const daysB = Math.max(0.5, (dueB - now) / (1000 * 60 * 60 * 24));
    // Higher ratio = more urgent relative to estimated effort
    const urgencyA = a.estimatedMinutes / daysA;
    const urgencyB = b.estimatedMinutes / daysB;
    if (urgencyB !== urgencyA) return urgencyB - urgencyA;
    return dueA - dueB;
  });
}

export function buildRealisticSchedule(
  tasks: SurvivalTask[],
  maxMinutes = 90
): Array<{ title: string; category: WorkCategory; subject: string; minutes: number; note: string }> {
  const ranked = prioritizeSurvivalTasks(tasks).filter((t) => !t.completed);
  const blocks: Array<{ title: string; category: WorkCategory; subject: string; minutes: number; note: string }> = [];
  let used = 0;

  for (const task of ranked) {
    if (used >= maxMinutes) break;
    const remainingBudget = maxMinutes - used;
    const chunk: SessionDuration = remainingBudget >= 40 && task.estimatedMinutes >= 40 ? 40 : remainingBudget >= 25 ? 25 : 15;
    if (chunk > remainingBudget) break;
    const nextStep = task.steps.find((s) => s.trim().length > 0) ?? `Work on ${task.title}`;
    blocks.push({
      title: `${task.title} — ${nextStep}`,
      category: task.category,
      subject: task.subject || "General",
      minutes: chunk,
      note: "Follow with a short break before starting the next block.",
    });
    used += chunk;
  }

  return blocks;
}
