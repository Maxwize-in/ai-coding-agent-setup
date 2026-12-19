---
description: Change an open PR based on the human's reply
argument-hint: "DEMO-123 reply from the human"
---

Revise the open PR for: $ARGUMENTS

The first word is the ticket key. The text after it is the human's change request (from the Slack thread or a Jira comment). If there is no text, read the latest comments with `node scripts/jira.mjs get <KEY>`.

**Never write on Jira**: no comments, no edits. Talk in Slack with `node scripts/slack.mjs --ticket <KEY> [--kind question|ready] [--pr N] "text"`.

1. **Find the PR.** `gh pr list --state open --search "<KEY> in:title" --json number,url,headRefName`. If there is none, say so with `--kind question` and stop.
2. **Only an approval?** If the reply approves with nothing to change, post `--kind ready --pr <N> "Reply \"approve\" on its own and the watcher merges it once CI passes."` and stop. You never merge.
3. **Is the request clear?** If you would have to guess on something important, post `--kind question` with at most 3 numbered questions (each with your default) and stop.
4. **Start.** `node scripts/jira.mjs move <KEY> "In Progress"`, `node scripts/slack.mjs --ticket <KEY> "🔁 Updating the PR"`, then `git fetch origin`, `git switch <headRefName>`, `git pull --ff-only` and `git merge --no-edit origin/main` (keeps the PR current; if it conflicts, resolve it as part of the change).
5. **Change.** Update or add tests for the requested behaviour first, then the code. Run `npm test` and `npm run build` until both pass. Do not try to open a browser: the watcher starts a live preview of your branch for the human. Change only what was asked.
6. **Push.** `git add` only the files you changed, commit as `<KEY>: <what changed>`, then `git push -u origin <headRefName>`. The PR updates by itself.
7. **Hand over.** `node scripts/jira.mjs move <KEY> "In Review"` and `node scripts/slack.mjs --ticket <KEY> --kind ready --pr <number> "Updated the PR: <what changed, 1 to 3 lines>. <PR url>"`.
8. **Stop.** `git switch main`. Never merge. Reply with a two-line summary.
