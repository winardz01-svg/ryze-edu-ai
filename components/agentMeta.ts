import {
  BookOpen,
  Lightbulb,
  ListChecks,
  MessageCircleQuestion,
  type LucideIcon,
} from "lucide-react";

export type AgentId = "summary" | "tutor" | "quiz" | "analogy";

export interface AgentMeta {
  id: AgentId;
  label: string;
  role: string;
  description: string;
  icon: LucideIcon;
  /** Static Tailwind classes so the compiler can see every color. */
  stripe: string;
  text: string;
  bg: string;
  softBg: string;
  border: string;
  dot: string;
  /** Solid background for the small icon tile (distinct per agent). */
  solid: string;
  gradient: string;
}

export const AGENTS: readonly AgentMeta[] = [
  {
    id: "summary",
    label: "Summarizer",
    role: "Key ideas",
    description: "Extracts the key concepts into a 5-bullet study summary.",
    icon: BookOpen,
    stripe: "border-l-amber-600",
    text: "text-amber-800",
    bg: "bg-amber-100",
    softBg: "bg-amber-50",
    border: "border-amber-200",
    dot: "bg-amber-600",
    solid: "bg-amber-700",
    gradient: "from-amber-600 to-orange-600",
  },
  {
    id: "tutor",
    label: "Socratic Tutor",
    role: "Guided questions",
    description: "Three step-by-step questions — hints stay hidden until you ask.",
    icon: MessageCircleQuestion,
    stripe: "border-l-emerald-700",
    text: "text-emerald-800",
    bg: "bg-emerald-100",
    softBg: "bg-emerald-50",
    border: "border-emerald-200",
    dot: "bg-emerald-700",
    solid: "bg-emerald-800",
    gradient: "from-emerald-700 to-teal-700",
  },
  {
    id: "quiz",
    label: "Quiz Master",
    role: "Practice check",
    description: "Three multiple-choice questions with explanations.",
    icon: ListChecks,
    stripe: "border-l-sky-700",
    text: "text-sky-800",
    bg: "bg-sky-100",
    softBg: "bg-sky-50",
    border: "border-sky-200",
    dot: "bg-sky-700",
    solid: "bg-sky-800",
    gradient: "from-sky-700 to-blue-700",
  },
  {
    id: "analogy",
    label: "Analogy Generator",
    role: "Intuition builder",
    description: "The hardest concept, explained with a memorable analogy.",
    icon: Lightbulb,
    stripe: "border-l-rose-700",
    text: "text-rose-800",
    bg: "bg-rose-100",
    softBg: "bg-rose-50",
    border: "border-rose-200",
    dot: "bg-rose-700",
    solid: "bg-rose-800",
    gradient: "from-rose-700 to-pink-700",
  },
];

export function getAgent(id: AgentId): AgentMeta {
  return AGENTS.find((agent) => agent.id === id) ?? AGENTS[0];
}
