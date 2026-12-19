# AI coding agent setup: Jira to Slack to pull request

The setup from the Maxwize Academy live session "Automate your coding with AI agents" (20 Dec 2026, Tamil).
An AI coding agent takes a Jira ticket assigned to you, works it on a branch, opens a pull request and talks to you in one Slack thread per ticket. You approve, and the watcher merges.

The sample app is IronPulse Fitness, a small gym membership manager (login, dashboard, members, settings).

**To set it up on your laptop, follow [SETUP.md](SETUP.md).**

## Run it
```bash
npm install
npm run dev      # http://localhost:5173  login: demo@ironpulse.test / demo1234
npm test         # Vitest
npm run build    # type check + build
```

Built with React, Vite, TypeScript, Tailwind and shadcn/ui. No backend; demo data is generated for today and stored in your browser.

## How the agent gets work
`npm run agent` runs on your laptop and checks Jira and Slack every 30 seconds. Nothing has to reach the laptop: no webhooks, no open ports.

- **Assign a ticket to yourself** in Jira, or post `DEMO-3 start this` in `#agent-demo`. The agent reads the ticket and either asks (if something important is unclear) or does the work and opens a PR.
- **One Slack thread per ticket.** Its first message is a card that keeps itself current: Jira link, status, a one-line summary, the PR and what the agent is doing. Everything the agent says about the ticket goes in that thread.
- **See the PR as the running app.** Each ready PR runs on its own port on this laptop, shared on your tailnet only: DEMO-2 → `https://<mac>.<tailnet>.ts.net:5202`. The link is on the card, in the thread and on the PR, and it reloads when the PR changes. It stops on merge.
- **Answer or ask for changes** by replying in the thread or commenting on the Jira ticket. It continues, or updates the same PR.
- **Approve** by replying `approve` (or reacting ✅) in the thread. The watcher, not the AI, merges once CI passes and moves the ticket to Done. Only your Slack replies count.
- **The agent never writes on Jira.** It reads tickets and moves their status; a hook blocks Jira comments.

Under the hood: `scripts/agent-watch.mjs` (the trigger), `/ticket` and `/revise` (`.claude/commands/`), `CLAUDE.md` (what the agent knows), `.claude/hooks/guard.mjs` (blocks pushes to main, force pushes, merges, `rm -rf`, `.env`, new packages and Jira writes), and small clients in `scripts/` with no dependencies. Settings come from your shell or `.env` (see `.env.example`); the agent's memory of threads is in `.agent/state.json` on your laptop.

## Open it on your phone (Tailscale)
With the phone signed in to the same tailnet:
```bash
npm run dev                                                   # http://localhost:5173
tailscale serve --bg --https=5443 http://localhost:5173       # tailnet only, not public
```
Then open `https://<your-mac>.<tailnet>.ts.net:5443` on the phone. Changes reload live. Stop with `tailscale serve --https=5443 off`.

## Licence
MIT. Use it, change it, share it.
