#!/usr/bin/env node
// Posts to #agent-demo. With --ticket, the message goes into that ticket's thread, under its card.
//   node scripts/slack.mjs --ticket DEMO-1 --summary "One line: what the ticket asks" "🤖 Working on it"
//   node scripts/slack.mjs --ticket DEMO-1 --kind question "1. ... 2. ..."
//   node scripts/slack.mjs --ticket DEMO-1 --kind ready --pr 7 "PR ready: <url>"
// kind: info (default), question (waits for your answer), ready (waits for approve or changes).
import { post } from './lib/slack.mjs';
import { postToTicket } from './lib/card.mjs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return '';
  const [value] = args.splice(i, 2).slice(1);
  return value || '';
};
const ticket = opt('ticket');
const kind = opt('kind') || 'info';
const pr = opt('pr');
const summary = opt('summary');
const text = args.join(' ').trim();

if (!text || !['info', 'question', 'ready', 'failed'].includes(kind)) {
  console.error('Usage: slack.mjs [--ticket KEY] [--kind info|question|ready] [--pr N] [--summary "one line"] "message"');
  process.exit(2);
}

const prefix = { info: '', question: '❓ ', ready: '✅ ', failed: '⚠️ ' }[kind];
const footer = {
  question: '\n_Reply in this thread, or comment on the Jira ticket._',
  ready: '\n_Reply *approve* (or react ✅) to merge. Reply with what to change, here or on the ticket, and I will update the PR._',
}[kind] || '';

const res = ticket
  ? await postToTicket(ticket, kind, `${prefix}${text}${footer}`, { pr, summary })
  : await post(text);
if (!res.ok) {
  console.log(`Slack skipped (${res.error}): ${text}`);
  process.exit(0);
}
console.log(`Posted to Slack${ticket ? ` (${ticket} thread)` : ''}: ${text}`);
