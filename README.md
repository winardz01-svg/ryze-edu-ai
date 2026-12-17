# TraceLearn

An adaptive study platform for IB Diploma students. Paste notes or a topic and a
council of four AI agents builds a study pack. When a student gets a question wrong,
a diagnosis step names the likely misconception and asks a targeted follow-up.

Built for Ryze Hacks 2026 (theme: AI in Education).

## What works today

- **Study pack:** Summarizer, Socratic Tutor, Quiz Master and Analogy agents run in parallel.
- **Adaptive diagnosis:** wrong quiz answers and tutor explanations are diagnosed, with a
  follow-up question. Short or vague guesses return "insufficient evidence" instead of a guess.
- **Progress tracking:** misconceptions, mastery and difficulty are stored in the browser
  (`localStorage`). There is no database and no accounts.

## Tech stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, lucide-react.
AI calls go to [OpenRouter](https://openrouter.ai) free models, server-side only.

## Setup

Requires Node.js 20.19 or newer.

```bash
npm ci
cp .env.example .env.local   # then put your own OpenRouter key in .env.local
npm run dev