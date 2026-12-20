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
  gradient: string;
}

export const AGENTS: readonly AgentMeta[] = [
  {
    id: "summary",
    label: "Summarizer",
    role: "Key ideas",
    description: "Extracts the key concepts into a 5-bullet study summary.",
    icon: BookOpen,
    stripe: "border-l-violet-600",
    text: "text-violet-700",
    bg: "bg-violet-100",
    softBg: "bg-violet-50",
    border: "border-violet-200",
    dot: "bg-violet-600",
    gradient: "from-violet-600 to-indigo-500",
  },
  {
    id: "tutor",
    label: "Socratic Tutor",
    role: "Guided questions",
    description: "Three step-by-step questions — hints stay hidden until you ask.",
    icon: MessageCircleQuestion,
    stripe: "border-l-fuchsia-500",
    text: "text-fuchsia-700",
    bg: "bg-fuchsia-100",
    softBg: "bg-fuchsia-50",
    border: "border-fuchsia-200",
    dot: "bg-fuchsia-500",
    gradient: "from-fuchsia-600 to-pink-500",
  },
  {
    id: "quiz",
    label: "Quiz Master",
    role: "Practice check",
    description: "Three multiple-choice questions with explanations.",
    icon: ListChecks,
    stripe: "border-l-cyan-500",
    text: "text-cyan-700",
    bg: "bg-cyan-100",
    softBg: "bg-cyan-50",
    border: "border-cyan-200",
    dot: "bg-cyan-500",
    gradient: "from-cyan-500 to-sky-500",
  },
  {
    id: "analogy",
    label: "Analogy",
    role: "Intuition builder",
    description: "The hardest concept, explained with a memorable analogy.",
    icon: Lightbulb,
    stripe: "border-l-amber-400",
    text: "text-amber-700",
    bg: "bg-amber-100",
    softBg: "bg-amber-50",
    border: "border-amber-200",
    dot: "bg-amber-400",
    gradient: "from-amber-400 to-orange-500",
  },
];

export function getAgent(id: AgentId): AgentMeta {
  return AGENTS.find((agent) => agent.id === id) ?? AGENTS[0];
}
