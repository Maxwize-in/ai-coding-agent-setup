// One Slack thread per ticket. Its first message is a card with everything you need at a glance
// (Jira link, status, short summary, PR, what the agent is doing), edited in place as things change.
// The agent's messages and yours are replies in that thread.
import { execFileSync } from 'node:child_process';
import { browseUrl, getIssue, plain } from './jira.mjs';
import { post, update } from './slack.mjs';
import { readState, updateTicket } from './state.mjs';

const AGENT_LINE = {
  info: '🤖 Working on it',
  question: '❓ Waiting for your answer',
  ready: '✅ PR ready, waiting for your approval',
  failed: '⚠️ Stopped, needs your input',
  done: '🚀 Merged',
};

// "owner/name" of this checkout's GitHub remote (or GITHUB_REPO), for the PR link on the card.
let repoCache;
const repo = () => {
  if (repoCache === undefined) {
    let url = '';
    try {
      url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {}
    repoCache = process.env.GITHUB_REPO || url.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/)?.[1] || '';
  }
  return repoCache;
};

function firstSentence(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  const m = t.match(/^.{20,200}?[.!?](\s|$)/);
  return (m ? m[0] : t.slice(0, 200)).trim();
}

export function cardText(issue, st = {}) {
  const f = issue.fields;
  const summary = st.summary || firstSentence(plain(f.description)) || 'No description.';
  const pr = st.pr ? `<https://github.com/${repo()}/pull/${st.pr}|PR #${st.pr}>` : 'No PR yet';
  const preview = st.preview ? ` · <${st.preview}|Open the app (preview)>` : '';
  const when = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return [
    `*<${browseUrl(issue.key)}|${issue.key} · ${f.summary}>*`,
    `${f.issuetype?.name || 'Ticket'} · *${f.status.name}* · ${f.assignee?.displayName || 'Unassigned'}`,
    `> ${summary}`,
    `${pr}${preview} · ${AGENT_LINE[st.kind] || 'Not started'}`,
    `_Updated ${when}_`,
  ].join('\n');
}

// Makes sure the ticket has a thread and a card; returns the state.
export async function ensureCard(key) {
  let st = readState()[key] || {};
  if (st.card) return st;
  const issue = await getIssue(key);
  const res = await post(cardText(issue, st), st.thread); // root when there is no thread yet; first reply in your thread
  if (!res.ok) return st;
  st = updateTicket(key, { thread: st.thread || res.ts, card: res.ts });
  return st;
}

export async function refreshCard(key) {
  const st = readState()[key];
  if (!st?.card) return;
  try {
    await update(st.card, cardText(await getIssue(key), st));
  } catch {
    // The card is a convenience; never fail the work for it.
  }
}

// Posts one message in the ticket's thread, records what the agent is waiting for, and refreshes the card.
export async function postToTicket(key, kind, text, { pr, summary } = {}) {
  if (summary) updateTicket(key, { summary });
  if (pr) updateTicket(key, { pr: Number(pr) });
  const st = await ensureCard(key);
  if (!st.thread) return { ok: false, error: 'no #agent-demo channel with the bot in it' };
  const res = await post(text, st.thread);
  if (res.ok) updateTicket(key, { kind, at: res.ts, ...(kind === 'question' ? { lastQuestion: text.slice(0, 800) } : {}) });
  await refreshCard(key);
  return res;
}
