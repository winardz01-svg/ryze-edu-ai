import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Study workspace · TraceLearn",
  description:
    "The TraceLearn workspace: build a study pack from your notes, practise with the AI Council, diagnose your reasoning, and organise ideas with Mind Maps.",
};

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return children;
}
