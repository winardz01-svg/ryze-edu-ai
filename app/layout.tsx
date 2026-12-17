import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TraceLearn",
  description:
    "Adaptive study platform for IB students: a council of AI agents builds a study pack, diagnoses misconceptions and adapts follow-up questions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}