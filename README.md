# Ryze Edu AI — TraceLearn

TraceLearn is a learning companion built for Diploma Engineers and NextGen Innovators. It combines AI-supported study and reasoning diagnosis with local workload planning and optional well-being reflection.

## Requirements

- Node.js 22 or newer (the project was originally developed with Next.js 16).
- An OpenRouter API key for AI-powered StudyPack and diagnosis features.

## Run locally

1. Extract this project folder.
2. Open a terminal in the folder containing `package.json`.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Create `.env.local` by copying `.env.example`, then add your own OpenRouter key:

   ```env
   OPENROUTER_API_KEY=your_actual_key
   ```

   Keep `.env.local` private. Never commit it or share it in screenshots.

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open http://localhost:3000.

To test the production build:

```bash
npm run build
npm run start
```

## Current features

### AI learning
- Four-agent StudyPack: summary, Socratic tutor, quiz, and analogy.
- Answer and reasoning diagnosis with evidence checks and insufficient-evidence safeguards.
- Adaptive difficulty and follow-up questions.
- Misconception tracking and the existing interactive Mind Map.
- Progress and saved study sessions in the current browser.

### Workload and well-being
- Add and manage assessments, projects, essays, assignments, and revision commitments.
- Due-date and estimated-effort overview.
- Survival Mode priority sequence based on entered deadlines and effort.
- Optional self-reported energy and overwhelm check-ins.
- Sustainable session-length suggestions.
- Private learning reflections.

## Data and privacy notes

- Study progress and sessions use browser local storage.
- Workload items, check-ins, and reflections are also stored in browser local storage on this device/browser; they are not synced to an account.
- The optional check-ins are self-reflection prompts, not medical or mental-health assessments.
- Study material submitted to AI features is sent to third-party AI models through OpenRouter. Do not submit sensitive personal information.

## Important

This is an early student project. AI output can be inaccurate; students should verify important academic information against their course materials and teacher guidance.
