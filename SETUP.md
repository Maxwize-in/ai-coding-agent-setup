# Set it up on your laptop

About 30 minutes. You need a Mac, Linux or Windows laptop, and accounts on Jira, Slack and GitHub. Free plans work.

## 1. Tools

| Tool | Why | Install |
| --- | --- | --- |
| Node.js 20 or newer | runs the app and the scripts | https://nodejs.org |
| Claude Code | the agent | `npm install -g @anthropic-ai/claude-code`, then run `claude` once and sign in. Needs a paid Claude plan. |
| GitHub CLI (`gh`) | opens and merges pull requests | https://cli.github.com, then `gh auth login` |
| Tailscale (optional) | opens previews on your phone | https://tailscale.com/download |

## 2. Your own copy

1. Download this repo (Code → Download ZIP) or use it as a template.
2. Create a new GitHub repository and push the code to it. The agent opens pull requests there.
3. In the folder: `npm install`, then `npm run dev`. Open http://localhost:5173. The login is filled in.
4. Run `claude` once in the folder and accept the trust prompt. This lets the project settings in `.claude/settings.json` apply.

## 3. Jira

1. Create a project. Note its key, for example `DEMO` or `GYM`.
2. Make an API token: https://id.atlassian.com/manage-profile/security/api-tokens
3. Add a few tickets. Start with clear ones ("Members list: add a search box"), then try a vague one to see the agent ask questions.

## 4. Slack

1. Create a channel named `#agent-demo`.
2. Create an app at https://api.slack.com/apps (From scratch). Under OAuth & Permissions, add these Bot Token Scopes:
   `chat:write`, `channels:read`, `channels:history`, `groups:read`, `groups:history`, `reactions:read`, `users:read`, `users:read.email`
3. Install it to your workspace and copy the Bot User OAuth Token (`xoxb-…`).
4. In `#agent-demo`, type `/invite @your-app-name`.

Your Slack email must match your Jira email. The watcher uses it to find you, and only your replies count.

## 5. Settings

Copy `.env.example` to `.env` and fill it in. `.env` is in `.gitignore`. Never commit it.

```bash
JIRA_BASE_URL=https://your-site.atlassian.net
JIRA_EMAIL=you@example.com
JIRA_API_TOKEN=...
DEMO_SLACK_TOKEN=xoxb-...
AGENT_PROJECT=DEMO
```

## 6. Run it

```bash
npm run dev      # the app, in one terminal
npm run agent    # the watcher, in another
```

Assign a ticket to yourself in Jira. Within 30 seconds the watcher starts Claude Code on it. A card appears in `#agent-demo` with one thread for that ticket. The agent either asks questions there or opens a pull request.

- Answer or ask for changes: reply in the ticket's thread.
- Start a ticket from Slack: post `DEMO-3 start this` in the channel.
- Approve: reply `approve` in the thread, or react ✅. The watcher, not the AI, merges once CI passes and moves the ticket to Done.

`npm run agent -- --dry` shows what it would do without doing it.

## What is in here

| Path | What it does |
| --- | --- |
| `scripts/agent-watch.mjs` | The trigger. Polls Jira and Slack every 30 seconds, runs `claude -p "/ticket KEY"` or `/revise`, merges on your approval. |
| `.claude/commands/ticket.md`, `revise.md` | What the agent does with a new ticket and with your reply. |
| `CLAUDE.md` | What the agent knows about the project and its rules. |
| `.claude/hooks/guard.mjs` | Blocks pushes to `main`, force pushes, merges, `rm -rf`, reading `.env`, new packages and writing on Jira. |
| `.claude/settings.json` | The commands the agent may run without asking. |
| `scripts/lib/` | Small Jira, Slack and preview clients with no dependencies. |
| `.agent/state.json` | Created on first run. Which Slack thread belongs to which ticket. Stays on your laptop. |

## Previews

Each ready pull request runs on its own port on your laptop, for example `DEMO-2` on port 5202. With Tailscale, it is shared on your tailnet only (never public), so you can open it on your phone. Without Tailscale it stays on `http://localhost:5202`.

## Use it on your own project

Copy `scripts/`, `.claude/` and `CLAUDE.md` into your repository. Then rewrite `CLAUDE.md` for your stack, and change the test and build commands in `.claude/commands/` and `.claude/settings.json`.

## Safety

- Keep the agent on a branch. A human approves every merge.
- Keep tokens in `.env` or your shell, never in the code.
- The agent runs on your laptop with your permissions. Read the hook and the allowlist before you widen them.
