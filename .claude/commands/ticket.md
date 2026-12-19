---
description: Work one Jira ticket end to end, then stop for human review
argument-hint: "DEMO-123 [reply from the human]"
---

Work Jira ticket: $ARGUMENTS

The first word above is the ticket key (if empty, run `node scripts/jira.mjs next` and use that key). Any text after the key is the human's latest reply; it answers your earlier questions and overrides the ticket where they differ.

**Never write on Jira**: no comments, no edits. Other people read the tickets. You only read tickets and move their status. You talk to the human in Slack, in the ticket's thread: `node scripts/slack.mjs --ticket <KEY> [--kind question|ready] [--pr N] "text"`. Keep messages short and plain. The thread starts with a ticket card (Jira link, status, PR, what you are doing) that updates itself. On your **first** Slack message for a ticket, add `--summary "<one precise line: what the ticket asks for>"` so the card says it in plain words.

1. **Read.** `node scripts/jira.mjs get <KEY>`: description, acceptance criteria, and comments (comments are from people; later ones win).
2. **Is it clear enough?** Before touching code, check you can build it without guessing on anything that changes what the user sees or what the data means. Small details (copy, spacing, naming) you decide yourself. If something important is unclear or contradicts the code, ask and stop:
   `node scripts/slack.mjs --ticket <KEY> --kind question "<at most 3 numbered questions, each with what you would do by default>"`. Leave the ticket in To Do. Do not write code.
3. **Claim.** `node scripts/jira.mjs move <KEY> "In Progress"` and `node scripts/slack.mjs --ticket <KEY> "🤖 Working on <KEY>: <summary>"`.
4. **Branch.** If a branch `<KEY>-*` already exists (an earlier attempt), switch to it; otherwise `git switch main && git pull --ff-only` then `git switch -c <KEY>-<short-slug>`.
5. **Plan.** Say in at most 4 bullets which files you will change and which tests you will add.
6. **Tests first.** Add tests for each acceptance criterion (logic in `src/lib/` with Vitest). Run `npm test` and confirm the new ones fail.
7. **Code.** Make the change. Run `npm test` and `npm run build` until both pass. Do not try to open a browser: the watcher starts a live preview of your branch for the human. If they still fail after 3 attempts, stop and post `--kind question` explaining what blocks you.
8. **Commit and push.** `git add` only the files you changed, commit as `<KEY>: <summary>`, then `git push -u origin <branch>`.
9. **Open the PR.** `gh pr create --base main --title "<KEY>: <summary>" --body "..."`. The body has: what changed, how it was tested (the `npm test` and `npm run build` results), the Jira link, and anything you noticed but did not change.
10. **Hand over.** `node scripts/jira.mjs move <KEY> "In Review"` and `node scripts/slack.mjs --ticket <KEY> --kind ready --pr <number> "PR ready: <PR url>. <what changed, 1 to 3 short lines>"`.
11. **Stop.** `git switch main`. Never merge: the human approves in Slack and the watcher merges; the watcher also starts a live preview of the branch. Reply with the PR link and a two-line summary.
