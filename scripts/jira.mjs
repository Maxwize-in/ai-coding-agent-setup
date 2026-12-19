#!/usr/bin/env node
// Jira commands for the agent. No dependencies.
//   node scripts/jira.mjs get DEMO-1                 ticket with description and comments (oldest first)
//   node scripts/jira.mjs next [PROJECT]              top "To Do" ticket
//   node scripts/jira.mjs move DEMO-1 "In Progress"
//   node scripts/jira.mjs reset DEMO-1                rehearsal reset (people run this, not the agent)
import { call, formatIssue, getIssue, label, move, search, unassign, QUESTION_LABEL, FAILED_LABEL } from './lib/jira.mjs';
import { forgetTicket } from './lib/state.mjs';

// The agent never writes comments on Jira: others read the tickets. It talks in Slack (scripts/slack.mjs).

const [cmd, key, ...rest] = process.argv.slice(2);

try {
  if (cmd === 'get' && key) {
    console.log(formatIssue(await getIssue(key)));
  } else if (cmd === 'next') {
    const [i] = await search(`project = ${key || 'DEMO'} AND statusCategory = "To Do" ORDER BY rank ASC, created ASC`, 1);
    console.log(i ? `${i.key}  ${i.fields.summary}` : 'No tickets in To Do.');
  } else if (cmd === 'move' && key && rest[0]) {
    console.log(await move(key, rest[0]));
  } else if (cmd === 'reset' && key) {
    const { comments = [] } = await call('GET', `/rest/api/3/issue/${key}/comment?maxResults=100`);
    for (const c of comments) await call('DELETE', `/rest/api/3/issue/${key}/comment/${c.id}`);
    await move(key, 'To Do');
    await label(key, QUESTION_LABEL, false);
    await label(key, FAILED_LABEL, false);
    await unassign(key);
    forgetTicket(key);
    console.log(`${key} reset: ${comments.length} comments removed, back in To Do, unassigned, agent memory cleared`);
  } else {
    console.error('Usage: jira.mjs get KEY | next [PROJECT] | move KEY "Status" | reset KEY');
    process.exit(2);
  }
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
