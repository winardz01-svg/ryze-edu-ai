import type { Metadata } from "next";
import { Instrument_Serif } from "next/font/google";

export const metadata: Metadata = {
  title: "Study workspace · TraceLearn",
  description:
    "The TraceLearn workspace: build a study pack from your notes, practise with the AI Council, diagnose your reasoning, and organise ideas with Mind Maps.",
};

const instrument = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${instrument.variable} workspace min-h-screen`}>{children}</div>;
}
