import type { Metadata } from "next";
import Image from "next/image";
import { Instrument_Serif } from "next/font/google";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { CouncilPreview } from "@/components/landing/CouncilPreview";
import { DiagnosisPreview } from "@/components/landing/DiagnosisPreview";
import { MindMapPreview } from "@/components/landing/MindMapPreview";
import { Reveal } from "@/components/landing/Reveal";
import { KineticHeading } from "@/components/landing/KineticHeading";
import { ZoomLink } from "@/components/landing/ZoomLink";
import { ParallaxLayer } from "@/components/landing/ParallaxLayer";
import { LiquidEdge } from "@/components/landing/LiquidEdge";
import { AnimatedNumber } from "@/components/AnimatedNumber";

const instrument = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  title: "TraceLearn — Understand more. Memorize less.",
  description:
    "An AI-powered study companion built for IB Diploma Programme students. Understand difficult topics, identify gaps in your knowledge, and make every study session more meaningful.",
};

const NAV_LINKS = [
  { href: "#problem", label: "The problem" },
  { href: "#companion", label: "The companion" },
  { href: "#council", label: "AI Council" },
  { href: "#diagnosis", label: "Diagnosis" },
  { href: "#mind-maps", label: "Mind maps" },
];

const PROBLEMS = [
  {
    title: "Volume is not understanding.",
    body: "Re-reading notes and highlighting can feel productive while the idea stays out of reach.",
  },
  {
    title: "An answer is not an explanation.",
    body: "A chatbot can hand you the result. It rarely shows you where your reasoning went wrong.",
  },
  {
    title: "Gaps stay invisible.",
    body: "You cannot fix a misconception you have not noticed. Guessing hides it. Explaining exposes it.",
  },
];

const STEPS = [
  {
    title: "Bring your material",
    body: "Paste your notes or type a topic. Add your subject, SL or HL level and topic so the questions fit your course.",
  },
  {
    title: "The council builds a study pack",
    body: "Summarizer, Socratic Tutor, Quiz Master and Analogy Generator work at the same time on the same material.",
  },
  {
    title: "Test your thinking",
    body: "Answer quiz questions, write your reasoning in your own words, and say how sure you were.",
  },
  {
    title: "Diagnose the gap",
    body: "TraceLearn reads the reasoning behind your answer, names the likely misconception and asks a guiding question instead of giving a lecture.",
  },
  {
    title: "Clear it and keep it",
    body: "A targeted follow-up helps you get past the misconception. Mind maps turn the pack into a visual overview, and your progress stays in your browser.",
  },
];

const DIAGNOSIS_LOOP = [
  "Answer a quiz question or write your reasoning.",
  "Say how sure you were, so a lucky guess is not counted as mastery.",
  "Read what you understand, what is off, and the likely misconception.",
  "Answer a guiding question and a targeted follow-up to clear it.",
];

const MIND_MAP_POINTS = [
  "Start from the summary's five key points.",
  "Explore branches, sub-topics and details around each idea.",
  "Expand any branch deeper when your revision calls for it.",
];

const DIFFERENTIATORS = [
  {
    title: "Designed around IB students",
    body: "Subject, SL/HL level and IB exam command terms shape the questions and explanations.",
  },
  {
    title: "Four specialized learning agents",
    body: "Not one general chatbot. Separate agents summarize, question, test and explain by analogy.",
  },
  {
    title: "Focus on understanding, not just answers",
    body: "You explain your reasoning and get feedback on the thinking, not only the mark.",
  },
  {
    title: "Reasoning diagnosis",
    body: "Misconceptions are named, tracked and revisited with targeted follow-up questions.",
  },
  {
    title: "Visual learning tools",
    body: "Mind maps and a progress view help you see connections and gaps at a glance.",
  },
];

const FACTS = [
  {
    value: "4",
    label: "Specialized AI agents",
    detail: "Summarizer, Socratic Tutor, Quiz Master and Analogy Generator.",
  },
  {
    value: "1",
    label: "Integrated study workspace",
    detail: "Study packs, quizzes, tutor, Mind Maps, progress and well-being tools.",
  },
  {
    value: "1",
    label: "Reasoning diagnosis loop",
    detail: "Diagnosis, guiding question, targeted follow-up and misconception tracking.",
  },
  {
    value: "1",
    label: "Mind Map generator",
    detail: "Turns key points into a branching visual map you can explore.",
  },
];

const FOOTER_ON_PAGE = [
  { href: "#problem", label: "The problem" },
  { href: "#companion", label: "The companion" },
  { href: "#council", label: "AI Council" },
  { href: "#diagnosis", label: "Reasoning diagnosis" },
  { href: "#mind-maps", label: "Mind maps" },
  { href: "#why", label: "Why TraceLearn" },
];

const FOOTER_WORKSPACE = [
  { href: "/app#study", label: "Study pack" },
  { href: "/app#quiz", label: "Quizzes" },
  { href: "/app#tutor", label: "Socratic Tutor" },
  { href: "/app#progress", label: "Progress" },
  { href: "/app#wellbeing", label: "Well-being" },
  { href: "/app#how", label: "How it works" },
];

function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`serif inline-flex items-baseline text-[27px] leading-none tracking-[-0.02em] ${
        dark ? "text-[var(--ivory)]" : "text-[var(--ink)]"
      }`}
    >
      Trace<span className="italic">Learn</span>
      <span className="not-italic text-[var(--accent)]">.</span>
    </span>
  );
}

function SectionMeta({
  index,
  label,
  right,
  dark = false,
}: {
  index: string;
  label: string;
  right?: string;
  dark?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-4 border-t pt-4 font-mono text-[10px] uppercase tracking-[0.2em] sm:text-[10.5px] ${
        dark ? "border-[var(--line-dark)] text-[var(--muted-dark)]" : "border-[var(--line)] text-[var(--muted)]"
      }`}
    >
      <span>
        <span className={dark ? "text-[var(--accent-soft)]" : "text-[var(--accent-ink)]"}>{index}</span>
        <span className="mx-2 opacity-50">/</span>
        {label}
      </span>
      <span className="hidden sm:inline">{right ?? "TraceLearn · IB Diploma Programme"}</span>
    </div>
  );
}

function Bracket({ position, dark = false }: { position: "tl" | "tr" | "bl" | "br"; dark?: boolean }) {
  const place = {
    tl: "left-0 top-0 border-l border-t",
    tr: "right-0 top-0 border-r border-t",
    bl: "left-0 bottom-0 border-l border-b",
    br: "right-0 bottom-0 border-r border-b",
  }[position];
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute z-30 h-4 w-4 ${place} ${
        dark ? "border-[var(--muted-dark)]" : "border-[var(--ink)]"
      } opacity-60`}
    />
  );
}

function StartButton({ tone = "ink", dark = false }: { tone?: "ink" | "accent"; dark?: boolean }) {
  const look =
    tone === "accent"
      ? "bg-[var(--accent)] text-[var(--ink)] hover:bg-[var(--ivory)]"
      : "bg-[var(--ink)] text-[var(--ivory)] hover:bg-[var(--accent-ink)] hover:text-white";
  return (
    <ZoomLink
      href="/app#study"
      className={`cta-sweep group inline-flex min-h-12 items-center gap-3 px-6 py-3.5 text-[15px] font-semibold transition-colors ${look} ${
        dark ? "focus-visible:outline-[var(--ivory)]" : ""
      }`}
    >
      Start learning
      <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-1" />
    </ZoomLink>
  );
}

export default function LandingPage() {
  return (
    <div className={`${instrument.variable} landing min-h-screen`}>
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}[data-kinetic] .kinetic-word{opacity:1!important;transform:none!important;animation:none!important}"}</style>
      </noscript>

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:bg-[var(--ink)] focus:px-4 focus:py-2 focus:text-sm focus:text-[var(--ivory)]"
      >
        Skip to content
      </a>

      {/* ---------------------------------------------------------------- */}
      {/* Navigation — the one translucent surface on this page.           */}
      {/* ---------------------------------------------------------------- */}
      <header className="landing-nav sticky top-0 z-50 border-b border-[var(--line)]">
        <nav
          aria-label="Main"
          className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12"
        >
          <a href="#top" aria-label="TraceLearn home" className="shrink-0">
            <Wordmark />
          </a>

          <ul className="hidden items-center gap-7 lg:flex">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="text-[12.5px] font-medium uppercase tracking-[0.14em] text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <a
            href="/app#study"
            className="group inline-flex min-h-9 shrink-0 items-center gap-2 bg-[var(--ink)] px-4 py-2 text-[13px] font-semibold text-[var(--ivory)] transition-colors hover:bg-[var(--accent-ink)] hover:text-white"
          >
            Start learning
            <ArrowUpRight aria-hidden className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        </nav>
      </header>

      <main id="main">
        {/* ============================================================== */}
        {/* 01 — HERO                                                       */}
        {/* ============================================================== */}
        <section id="top" aria-labelledby="hero-title" className="relative overflow-hidden">
          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
            <div className="hero-rise flex items-center justify-between gap-4 border-b border-[var(--line)] pb-4 pt-5 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--muted)] sm:text-[10.5px]">
              <span>01 — Overview</span>
              <span className="hidden md:inline">IB Diploma Programme · Study companion</span>
              <span>TraceLearn / 2026</span>
            </div>

            <div className="relative pb-10 pt-10 sm:pt-14 lg:min-h-[680px] lg:pb-0 lg:pt-16">
              {/* Solid accent panel that anchors the photograph on desktop. */}
              <ParallaxLayer
                className="absolute bottom-0 right-0 z-0 hidden h-[64%] w-[34%] lg:block"
                speed={-0.04}
                max={16}
              >
                <div aria-hidden className="h-full w-full bg-[var(--accent)]" />
              </ParallaxLayer>

              <div className="relative z-10">
                <p className="hero-rise font-mono text-[10.5px] uppercase tracking-[0.22em] text-[var(--accent-ink)]">
                  For IB Diploma Programme students
                </p>
                <KineticHeading
                  as="h1"
                  id="hero-title"
                  eager
                  delay={80}
                  stagger={70}
                  lineClassName="whitespace-nowrap"
                  className="serif mt-5 text-[clamp(2.55rem,11.6vw,4.8rem)] leading-[0.92] tracking-[-0.028em] sm:text-[clamp(4rem,9.4vw,9.2rem)] lg:leading-[0.88]"
                  lines={[{ text: "Understand more." }, { text: "Memorize less." }]}
                />
              </div>

              <div className="hero-rise hero-rise-delay-2 relative z-10 mt-8 max-w-[430px] lg:mt-10">
                <p className="text-[16px] leading-relaxed text-[var(--muted)] sm:text-[17px]">
                  An intelligent study companion built for IB students. Understand difficult topics, identify gaps
                  in your knowledge, and make every study session more meaningful.
                </p>
                <div className="mt-7">
                  <StartButton />
                </div>
                <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted)]">
                  No sign-up · Opens the study workspace
                </p>
              </div>

              {/* Desktop composition: headline runs behind the photographic subject. */}
              <ParallaxLayer
                className="pointer-events-none absolute bottom-0 right-0 z-20 hidden w-[56%] max-w-[820px] select-none lg:block"
                speed={0.05}
                max={20}
              >
                <div className="hero-mask relative">
                  <Bracket position="tl" />
                  <Bracket position="br" />
                  <Image
                    src="/landing/student-cutout.webp"
                    alt="A student wearing headphones, working on a laptop at a library desk, seen from behind."
                    width={1000}
                    height={804}
                    priority
                    sizes="(min-width: 1024px) 56vw, 100vw"
                    className="h-auto w-full drop-shadow-[0_26px_34px_rgba(22,21,17,0.22)]"
                  />
                </div>
              </ParallaxLayer>

              <div className="hero-rise hero-rise-delay-3 absolute bottom-5 left-0 z-10 hidden items-center gap-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted)] lg:flex">
                <ArrowDown aria-hidden className="h-3.5 w-3.5" />
                <span>Scroll to explore</span>
                <span aria-hidden className="h-px w-8 bg-[var(--line)]" />
                <span>Plate 01 · Quiet study area</span>
              </div>

              {/* Mobile and tablet: the photograph sits below the message. */}
              <div className="relative mt-10 flex justify-end lg:hidden">
                <div aria-hidden className="absolute bottom-0 right-0 h-[82%] w-[74%] bg-[var(--accent)]" />
                <div className="hero-mask relative z-10 w-[88%] max-w-[460px]">
                  <Bracket position="tl" />
                  <Bracket position="br" />
                  <Image
                    src="/landing/student-cutout.webp"
                    alt="A student wearing headphones, working on a laptop at a library desk, seen from behind."
                    width={1000}
                    height={804}
                    sizes="(max-width: 1023px) 88vw, 0px"
                    className="h-auto w-full drop-shadow-[0_18px_26px_rgba(22,21,17,0.2)]"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 02 — THE PROBLEM                                                */}
        {/* ============================================================== */}
        <section id="problem" aria-labelledby="problem-title" className="bg-[var(--ink)] text-[var(--ivory)]">
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
            <Reveal>
              <SectionMeta dark index="02" label="The problem" right="Why studying feels harder than it should" />
            </Reveal>

            <div className="mt-10 grid gap-12 lg:mt-16 lg:grid-cols-12 lg:gap-10">
              <Reveal className="lg:col-span-7">
                <KineticHeading
                  as="h2"
                  id="problem-title"
                  className="serif text-[clamp(2.5rem,5.2vw,5.2rem)] leading-[0.98] tracking-[-0.02em]"
                  lines={[
                    { text: "Information is everywhere." },
                    { text: "Understanding is not.", className: "text-[var(--accent-soft)]" },
                  ]}
                />
                <p className="mt-7 max-w-xl text-base leading-relaxed text-[var(--muted-dark)] sm:text-[17px]">
                  IB students are surrounded by notes, textbooks, past papers and instant answers. The hard part
                  is not finding information. It is making sense of a difficult concept, noticing the gap in your
                  own thinking, and knowing what to study next.
                </p>
              </Reveal>

              <Reveal className="lg:col-span-5" delay={120}>
                <ol className="border-t border-[var(--line-dark)]">
                  {PROBLEMS.map((item, i) => (
                    <li
                      key={item.title}
                      className="grid grid-cols-[40px_1fr] gap-4 border-b border-[var(--line-dark)] py-6"
                    >
                      <span className="font-mono text-[11px] text-[var(--accent-soft)]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div>
                        <h3 className="serif text-[24px] leading-tight">{item.title}</h3>
                        <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--muted-dark)]">{item.body}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </Reveal>
            </div>
          </div>
          <LiquidEdge fill="var(--ivory)" />
        </section>

        {/* ============================================================== */}
        {/* 03 — THE SOLUTION                                               */}
        {/* ============================================================== */}
        <section id="companion" aria-labelledby="companion-title">
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
            <Reveal>
              <SectionMeta index="03" label="The companion" right="One study companion, from notes to understanding" />
            </Reveal>

            <div className="mt-10 grid gap-12 lg:mt-16 lg:grid-cols-12 lg:gap-10">
              <Reveal className="lg:col-span-5">
                <KineticHeading
                  as="h2"
                  id="companion-title"
                  className="serif text-[clamp(2.4rem,4.6vw,4.6rem)] leading-[0.98] tracking-[-0.02em]"
                  lines={[{ text: "One place to turn material into understanding." }]}
                />
                <p className="mt-6 max-w-md text-base leading-relaxed text-[var(--muted)] sm:text-[17px]">
                  TraceLearn is an AI-powered study companion built for the IB Diploma Programme. Paste your notes
                  or name a topic. The council builds a study pack around it, then helps you test and refine what
                  you actually know.
                </p>
                <p className="mt-6 border-l-2 border-[var(--accent)] pl-4 text-[15px] leading-relaxed text-[var(--ink)]">
                  Built for the IB Diploma Programme, with SL and HL levels and exam command terms in mind.
                </p>
              </Reveal>

              <div className="lg:col-span-7">
                <ol>
                  {STEPS.map((step, i) => (
                    <Reveal key={step.title} delay={i * 60}>
                      <li className="grid grid-cols-[44px_1fr] gap-4 border-t border-[var(--line)] py-6 last:border-b sm:grid-cols-[64px_1fr] sm:gap-6 sm:py-7">
                        <span className="font-mono text-[11px] text-[var(--accent-ink)] sm:text-xs">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <h3 className="serif text-[26px] leading-tight sm:text-[30px]">{step.title}</h3>
                          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[var(--muted)]">{step.body}</p>
                        </div>
                      </li>
                    </Reveal>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 04 — THE AI COUNCIL                                             */}
        {/* ============================================================== */}
        <section id="council" aria-labelledby="council-title" className="border-t border-[var(--line)] bg-[var(--paper)]">
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
            <Reveal>
              <SectionMeta index="04" label="The AI Council" right="Four agents · one study pack" />
              <div className="mt-8 grid gap-8 lg:mt-12 lg:grid-cols-12 lg:items-end">
                <KineticHeading
                  as="h2"
                  id="council-title"
                  className="serif text-[clamp(2.4rem,4.8vw,4.8rem)] leading-[0.98] tracking-[-0.02em] lg:col-span-7"
                  lines={[{ text: "Four specialists." }, { text: "One study pack." }]}
                />
                <p className="max-w-lg text-base leading-relaxed text-[var(--muted)] sm:text-[17px] lg:col-span-5">
                  Each agent has one job. You get a summary, guided questions, a quiz and an analogy from the same
                  material — built at the same time instead of one generic reply.
                </p>
              </div>
            </Reveal>

            <Reveal className="mt-12 lg:mt-16" delay={100}>
              <div className="mask-reveal">
                <CouncilPreview />
              </div>
            </Reveal>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 05 — REASONING DIAGNOSIS                                        */}
        {/* ============================================================== */}
        <section id="diagnosis" aria-labelledby="diagnosis-title" className="bg-[var(--ink)] text-[var(--ivory)]">
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
            <Reveal>
              <SectionMeta dark index="05" label="Reasoning diagnosis" right="Feedback on the thinking, not just the mark" />
            </Reveal>

            <div className="mt-10 grid gap-12 lg:mt-16 lg:grid-cols-12 lg:gap-10">
              <Reveal className="lg:col-span-5">
                <KineticHeading
                  as="h2"
                  id="diagnosis-title"
                  className="serif text-[clamp(2.4rem,4.6vw,4.6rem)] leading-[0.98] tracking-[-0.02em]"
                  lines={[{ text: "The answer is the start. The reasoning is the point." }]}
                />
                <p className="mt-6 max-w-md text-base leading-relaxed text-[var(--muted-dark)] sm:text-[17px]">
                  A wrong answer is useful information. TraceLearn reads the explanation behind your answer, names
                  the likely misconception, and separates what you already understand from what is off. Then it
                  asks a guiding question instead of handing over a lecture.
                </p>

                <ol className="mt-8 border-t border-[var(--line-dark)]">
                  {DIAGNOSIS_LOOP.map((item, i) => (
                    <li
                      key={item}
                      className="grid grid-cols-[36px_1fr] gap-3 border-b border-[var(--line-dark)] py-3.5 text-[14.5px] leading-relaxed text-[var(--ivory)]"
                    >
                      <span className="font-mono text-[10.5px] text-[var(--accent-soft)]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>

                <p className="mt-6 max-w-md text-sm leading-relaxed text-[var(--muted-dark)]">
                  If your explanation is too thin to judge, TraceLearn says so instead of guessing. Progress and
                  misconceptions are saved in this browser only.
                </p>
              </Reveal>

              <Reveal className="lg:col-span-7" delay={120}>
                <div className="mask-reveal">
                  <DiagnosisPreview />
                </div>
              </Reveal>
            </div>
          </div>
          <LiquidEdge fill="var(--ivory)" />
        </section>

        {/* ============================================================== */}
        {/* 06 — MIND MAPS                                                  */}
        {/* ============================================================== */}
        <section id="mind-maps" aria-labelledby="mind-maps-title">
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
            <Reveal>
              <SectionMeta index="06" label="Mind maps" right="Visual learning for complex topics" />
            </Reveal>

            <div className="mt-10 grid gap-12 lg:mt-16 lg:grid-cols-12 lg:gap-10">
              <Reveal className="min-w-0 lg:col-span-4">
                <KineticHeading
                  as="h2"
                  id="mind-maps-title"
                  className="serif text-[clamp(2.4rem,4.4vw,4.4rem)] leading-[0.98] tracking-[-0.02em]"
                  lines={[{ text: "See how the ideas fit together." }]}
                />
                <p className="mt-6 max-w-md text-base leading-relaxed text-[var(--muted)] sm:text-[17px]">
                  Every study pack can become a Mind Map. Start with the key points from the summary, then move
                  through branches, sub-topics and details. Zoom in, click a node to inspect it, or expand a
                  branch deeper when your revision calls for it.
                </p>
                <ul className="mt-7 border-t border-[var(--line)]">
                  {MIND_MAP_POINTS.map((point) => (
                    <li
                      key={point}
                      className="flex gap-3 border-b border-[var(--line)] py-3.5 text-[14.5px] leading-snug"
                    >
                      <span aria-hidden className="mt-[8px] h-1 w-1 shrink-0 bg-[var(--accent)]" />
                      {point}
                    </li>
                  ))}
                </ul>
              </Reveal>

              <Reveal className="min-w-0 lg:col-span-8" delay={120}>
                <div className="mask-reveal">
                  <MindMapPreview />
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 07 — WHY TRACELEARN + PRODUCT FACTS                             */}
        {/* ============================================================== */}
        <section id="why" aria-labelledby="why-title" className="border-t border-[var(--line)] bg-[var(--paper)]">
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
            <Reveal>
              <SectionMeta index="07" label="Why TraceLearn" right="Built for the IB Diploma Programme" />
              <div className="mt-8 grid gap-8 lg:mt-12 lg:grid-cols-12 lg:items-end">
                <KineticHeading
                  as="h2"
                  id="why-title"
                  className="serif text-[clamp(2.4rem,4.8vw,4.8rem)] leading-[0.98] tracking-[-0.02em] lg:col-span-7"
                  lines={[{ text: "Built for the way IB students study." }]}
                />
                <p className="max-w-lg text-base leading-relaxed text-[var(--muted)] sm:text-[17px] lg:col-span-5">
                  TraceLearn is not a general-purpose chatbot with a study theme. Every part of it is aimed at
                  understanding difficult material and finding the gaps that hold you back.
                </p>
              </div>
            </Reveal>

            <div className="mt-12 grid gap-px border border-[var(--line)] bg-[var(--line)] md:grid-cols-2 lg:mt-16">
              {DIFFERENTIATORS.map((item, i) => {
                const last = i === DIFFERENTIATORS.length - 1;
                return (
                  <Reveal
                    key={item.title}
                    delay={i * 60}
                    className={`bg-[var(--paper)] ${last ? "md:col-span-2" : ""}`}
                  >
                    <article className={`flex h-full flex-col p-6 sm:p-8 ${last ? "md:flex-row md:items-baseline md:gap-10" : ""}`}>
                      <div className="flex items-baseline gap-4">
                        <span className="font-mono text-[11px] text-[var(--accent-ink)]">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <h3 className="serif text-[25px] leading-tight sm:text-[28px]">{item.title}</h3>
                      </div>
                      <p
                        className={`mt-2.5 max-w-xl text-[15px] leading-relaxed text-[var(--muted)] ${
                          last ? "md:mt-0 md:flex-1" : ""
                        }`}
                      >
                        {item.body}
                      </p>
                    </article>
                  </Reveal>
                );
              })}
            </div>

            <Reveal className="mt-10" delay={100}>
              <div className="border border-[var(--line)] bg-[var(--ivory)]">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--line)] px-5 py-3.5 sm:px-7">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[var(--muted)]">
                    TraceLearn today
                  </p>
                  <p className="text-xs text-[var(--muted)]">Product facts, not adoption numbers.</p>
                </div>
                <dl className="grid grid-cols-2 lg:grid-cols-4">
                  {FACTS.map((fact, i) => (
                    <div
                      key={fact.label}
                      className={`border-[var(--line)] p-5 sm:p-7 ${i % 2 === 1 ? "border-l" : ""} ${
                        i >= 2 ? "border-t lg:border-t-0" : ""
                      } ${i >= 1 ? "lg:border-l" : ""}`}
                    >
                      <dd>
                        <AnimatedNumber
                          value={Number(fact.value)}
                          className="serif block text-[64px] leading-none sm:text-[76px]"
                        />
                        <span className="mt-3 block text-[14.5px] font-semibold leading-snug">{fact.label}</span>
                        <span className="mt-1 block text-xs leading-relaxed text-[var(--muted)]">{fact.detail}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Reveal>

            <Reveal className="mt-8" delay={140}>
              <p className="max-w-3xl text-sm leading-relaxed text-[var(--muted)]">
                Also included: optional well-being and workload tools — check-ins, a private reflection journal,
                study session planning and Survival Mode. Everything is saved in your browser. There is no
                account.
              </p>
            </Reveal>
          </div>
        </section>

        {/* ============================================================== */}
        {/* 08 — FINAL CTA                                                  */}
        {/* ============================================================== */}
        <section id="start" aria-labelledby="cta-title" className="bg-[var(--ink)] text-[var(--ivory)]">
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28 lg:px-12 lg:py-36">
            <Reveal>
              <SectionMeta dark index="08" label="Early access" right="No waitlist · No sign-up" />
            </Reveal>

            <div className="mt-10 grid gap-10 lg:mt-16 lg:grid-cols-12 lg:items-end">
              <Reveal className="lg:col-span-9">
                <KineticHeading
                  as="h2"
                  id="cta-title"
                  className="serif text-[clamp(2.5rem,6vw,6.2rem)] leading-[0.96] tracking-[-0.02em]"
                  lines={[
                    {
                      parts: [
                        { text: "Your IB journey deserves more than" },
                        { text: "another chatbot.", className: "italic text-[var(--accent-soft)]" },
                      ],
                    },
                  ]}
                />
                <p className="mt-7 max-w-xl text-base leading-relaxed text-[var(--muted-dark)] sm:text-[17px]">
                  Start building a better way to learn with TraceLearn. Early access is open to every IB student.
                  Open the workspace and bring a topic you are stuck on.
                </p>
              </Reveal>

              <Reveal className="lg:col-span-3 lg:flex lg:justify-end" delay={120}>
                <div>
                  <StartButton tone="accent" dark />
                  <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--muted-dark)]">
                    Early access is open
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
          <LiquidEdge fill="var(--ivory)" />
        </section>
      </main>

      {/* ============================================================== */}
      {/* 09 — FOOTER                                                     */}
      {/* ============================================================== */}
      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <a href="#top" aria-label="TraceLearn home" className="inline-block">
                <Wordmark />
              </a>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--muted)]">
                An AI-powered study companion for IB Diploma Programme students. Understand difficult topics, find
                gaps in your knowledge, and make every study session count.
              </p>
              <a
                href="/app"
                className="group mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink)] underline decoration-[var(--line)] underline-offset-4 transition-colors hover:text-[var(--accent-ink)] hover:decoration-[var(--accent)]"
              >
                Open the study workspace
                <ArrowUpRight
                  aria-hidden
                  className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </a>
            </div>

            <nav aria-label="On this page" className="lg:col-span-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">On this page</p>
              <ul className="mt-4 space-y-2.5 text-sm">
                {FOOTER_ON_PAGE.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className="text-[var(--ink)] transition-colors hover:text-[var(--accent-ink)]">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label="In the workspace" className="lg:col-span-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
                In the workspace
              </p>
              <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
                {FOOTER_WORKSPACE.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className="text-[var(--ink)] transition-colors hover:text-[var(--accent-ink)]">
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="mt-12 flex flex-col gap-4 border-t border-[var(--line)] pt-6 text-xs leading-relaxed text-[var(--muted)] md:flex-row md:items-start md:justify-between">
            <p>© 2026 TraceLearn. Built as a Ryze Hacks 2026 project.</p>
            <p className="max-w-xl md:text-right">
              Photograph:{" "}
              <a
                href="https://unsplash.com/photos/klbApl9mxr0"
                target="_blank"
                rel="noreferrer"
                className="underline decoration-[var(--line)] underline-offset-2 transition-colors hover:text-[var(--ink)]"
              >
                Zoshua Colah on Unsplash
              </a>
              . Notes you paste are sent to third-party AI models via OpenRouter. AI can make mistakes.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
