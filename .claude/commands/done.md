---
description: After a human merged the PR, close the Jira ticket
argument-hint: "DEMO-123"
---

Close Jira ticket $ARGUMENTS after review.

1. Find the PR: `gh pr list --state all --search "$ARGUMENTS in:title" --json number,title,state,url,mergedBy`.
2. If the PR is not `MERGED`, stop and say it is still waiting for approval. Do not merge it yourself.
3. If it is merged: `git switch main && git pull --ff-only`, run `npm test` and `npm run build`, then `node scripts/jira.mjs move $ARGUMENTS "Done"` and `node scripts/slack.mjs --ticket $ARGUMENTS "🚀 Merged by <mergedBy>. $ARGUMENTS is Done."`.
