# IronPulse Fitness (agent demo)

A small gym membership manager used to show an AI agent working Jira tickets. React 19, Vite, TypeScript, Tailwind v4 and shadcn/ui. No backend: data is seeded relative to today and kept in localStorage. Sign-in is demo-only (`src/lib/auth.tsx`).

## Commands
- `npm test`: unit tests (Vitest). Must pass before any commit.
- `npm run build`: type check and production build. Must pass before any commit.
- `npm run lint`: oxlint.
- `npm run dev`: http://localhost:5173, demo login `demo@ironpulse.test` / `demo1234`.
- `node scripts/jira.mjs get|next|move|comment`: Jira.
- `node scripts/slack.mjs "text"`: post to the demo Slack channel.

## Code map
- `src/pages/`: `login`, `dashboard`, `members`, `settings`.
- `src/components/ui/`: shadcn/ui components. Use these; don't hand-roll buttons, inputs, dialogs or tables. Add a missing one with `npx shadcn@latest add <name>` only if the ticket needs it.
- `src/lib/members.ts`: membership rules (status, revenue, counts). Pure functions with tests in `members.test.ts`. Put new business logic in `src/lib/` with tests, not inside components.
- `src/lib/store.tsx`: app data and actions. `src/data/seed.ts`: demo data.
- Dates are `yyyy-mm-dd` strings; use helpers in `src/lib/dates.ts`. Money is whole rupees; show it with `formatINR`.

## How we work
- One ticket, one branch: `DEMO-12-short-slug`, from an up-to-date `main`.
- Write tests for each acceptance criterion first, then the code.
- Commit messages: `DEMO-12: imperative summary`.
- Open a PR and stop. A human reviews and merges. Never merge, never push to `main`, never force push.
- No new npm packages. Keep changes to what the ticket asks; note anything else in the PR body.
- UI copy: short sentences, no exclamation marks.
