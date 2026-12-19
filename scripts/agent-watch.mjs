#!/usr/bin/env node
// The trigger: watches Jira and Slack from this laptop and runs the coding agent, one job at a time.
//
//   npm run agent            check every 30 s until Ctrl+C
//   npm run agent -- --once  one check, then exit (for testing)
//   npm run agent -- --dry   show what it would do, change nothing
//
// The agent never writes on Jira (others read the tickets); it only moves the status.
// It talks in #agent-demo, one thread per ticket. What starts work (tickets in PROJECT assigned to you):
//   To Do, never seen before                       -> /ticket KEY
//   it asked a question, you answered              -> /ticket KEY (or /revise) with your answer
//      (answer in the Slack thread, or as a comment on the Jira ticket)
//   PR ready, you reply "approve" or react ✅       -> this script merges the PR and moves the ticket to Done
//   PR ready, you reply anything else / comment    -> /revise KEY with your request
//   a new message in #agent-demo naming a ticket   -> that message becomes the ticket's thread, and it is read
//      ("DEMO-3 start this")                          as a start, answer, change or approval, whichever fits
// Only your Slack replies count (the Slack user with your Jira email, plus DEMO_SLACK_APPROVERS).
// Polling means nothing has to reach the laptop: no webhooks, no open ports.
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { getIssue, move, plain, search } from './lib/jira.mjs';
import { channelMessagesAfter, reactionsOn, repliesAfter, userIdByEmail } from './lib/slack.mjs';
import { postToTicket, refreshCard } from './lib/card.mjs';
import { startPreview, stopPreview } from './lib/previews.mjs';
import { readState, updateTicket } from './lib/state.mjs';
import { setting } from './lib/env.mjs';

const PROJECT = (setting('AGENT_PROJECT', { required: false }) || 'DEMO').toUpperCase();
const POLL_MS = Number(process.env.AGENT_POLL_SECONDS || 30) * 1000;
const RUN_LIMIT_MS = 20 * 60 * 1000;
const ONCE = process.argv.includes('--once');
const DRY = process.argv.includes('--dry');
// An approval anywhere in the message ("approve", "I approve this PR - please merge", "lgtm", "ship it"),
// unless it is held back or conditional ("don't merge yet", "approve once the filter is fixed").
const APPROVE_WORDS = /\b(approve[ds]?|lgtm|looks good|merge( it| this)?|ship( it)?)\b/i;
const HOLD_WORDS = /\b(don'?t|do not|not|never|hold|wait|after|once|but|except|before|until|if)\b/i;
const APPROVE = { test: (text) => APPROVE_WORDS.test(text) && !HOLD_WORDS.test(text) };
const APPROVE_REACTIONS = new Set(['white_check_mark', 'heavy_check_mark', 'ballot_box_with_check']);
const root = new URL('..', import.meta.url).pathname;

const settings = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8'));
const allowedTools = settings.permissions.allow;
const approvers = new Set((setting('DEMO_SLACK_APPROVERS', { required: false }) || '').split(',').map((s) => s.trim()).filter(Boolean));
const me = await userIdByEmail(setting('JIRA_EMAIL'));
if (me) approvers.add(me);
const handled = new Set(); // one action per reply, so a failed run is not repeated forever
const KEY_RE = new RegExp(`\\b(${PROJECT}-\\d+)\\b`, 'i');
// Top-level messages are read from the first start on; older ones are history. `seen` keeps the ones acted on.
const channelState = readState()._channel || {};
const channelCursor = channelState.cursor || String(Date.now() / 1000);
const seen = new Set(channelState.seen || []);
updateTicket('_channel', { cursor: channelCursor, seen: [...seen] });

const time = () => new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const log = (msg) => console.log(`\x1b[2m${time()}\x1b[0m ${msg}`);
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const oneLine = (text) => text.replace(/\s+/g, ' ').trim().slice(0, 600);

async function say(key, kind, text) {
  await postToTicket(key, kind, text);
}

// Your answers since the agent's last message: Slack thread replies (approvers only) and Jira comments.
async function answersSince(issue, st) {
  const replies = (await repliesAfter(st.thread, st.at)).filter((m) => approvers.has(m.user));
  const sinceMs = Number(st.at) * 1000;
  const comments = (issue.fields.comment?.comments || []).filter((c) => Date.parse(c.created) > sinceMs);
  return [
    ...replies.map((m) => ({ id: `slack:${m.ts}`, text: m.text, where: 'Slack' })),
    ...comments.map((c) => ({ id: `jira:${c.id}`, text: plain(c.body).trim(), where: `Jira (${c.author.displayName})` })),
  ];
}

async function approved(st, replies) {
  if (replies.some((r) => r.where === 'Slack' && APPROVE.test(r.text))) return true;
  const reactions = await reactionsOn(st.at);
  return reactions.some((r) => APPROVE_REACTIONS.has(r.name) && r.users?.some((u) => approvers.has(u)));
}

// Decide what, if anything, to do for one ticket.
async function nextAction(issue, state) {
  const key = issue.key;
  const status = issue.fields.status.name.toLowerCase();
  const st = state[key];
  if (!st) return status === 'to do' ? { kind: 'new', marker: 'new', command: `/ticket ${key}` } : null;
  if (!['question', 'ready', 'failed'].includes(st.kind)) return null;

  const answers = await answersSince(issue, st);
  if (answers.length === 0) return null;
  const marker = answers.at(-1).id;
  const asked = st.kind === 'question' && st.lastQuestion ? `Your earlier question was: ${oneLine(st.lastQuestion)} || ` : '';
  const text = asked + answers.map((a) => `[${a.where}] ${oneLine(a.text)}`).join(' | ');
  const followUp = status === 'in review' || st.kind === 'ready' ? '/revise' : '/ticket';

  if (st.kind === 'ready' && (await approved(st, answers))) return { kind: 'approve', marker, pr: st.pr };
  return { kind: st.kind === 'question' ? 'answer' : 'change', marker, note: text, command: `${followUp} ${key} Reply from the human: ${text}` };
}

function workingTreeClean() {
  return sh('git', ['status', '--porcelain']) === '';
}

// Your checkout stays on main: the agent's tools and this watcher always run the current code,
// and each PR is seen through its own preview folder instead.
function backToMain() {
  try {
    if (sh('git', ['branch', '--show-current']) !== 'main') sh('git', ['switch', 'main']);
    sh('git', ['pull', '--ff-only', '--quiet']);
  } catch (err) {
    log(`\x1b[33m  Could not return to main:\x1b[0m ${err.message.split('\n')[0]}`);
  }
}

// Runs Claude Code headless and prints a short line for each step, so people can watch it work.
function runAgent(command) {
  return new Promise((resolve) => {
    const args = ['-p', command, '--permission-mode', 'acceptEdits', '--output-format', 'stream-json', '--verbose', '--allowedTools', ...allowedTools];
    const child = spawn('claude', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => child.kill('SIGTERM'), RUN_LIMIT_MS);
    let buffer = '';
    let result = null;
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let nl;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        let event;
        try {
          event = JSON.parse(line);
        } catch {
          continue;
        }
        if (event.type === 'assistant') {
          for (const part of event.message?.content || []) {
            if (part.type === 'tool_use') {
              const input = part.input || {};
              if (part.name === 'Bash') log(`  \x1b[36m$\x1b[0m ${String(input.command).split('\n')[0].slice(0, 110)}`);
              else if (['Edit', 'Write', 'MultiEdit'].includes(part.name)) log(`  \x1b[33m✎\x1b[0m ${String(input.file_path).replace(root, '')}`);
            } else if (part.type === 'text' && part.text.trim()) {
              log(`  ${part.text.trim().split('\n')[0].slice(0, 140)}`);
            }
          }
        } else if (event.type === 'result') {
          result = event;
        }
      }
    });
    child.stderr.on('data', () => {});
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0 && result && !result.is_error, result, code });
    });
  });
}

// Runs the PR's branch as the app on its own port and shares it on your tailnet. Link goes on the card,
// in the thread (first time) and on the PR. Later runs move the same preview to the new commits.
async function refreshPreview(key) {
  const st = readState()[key];
  if (!st?.pr || st.kind !== 'ready') return;
  try {
    const branch = JSON.parse(sh('gh', ['pr', 'view', String(st.pr), '--json', 'headRefName'])).headRefName;
    const url = await startPreview(key, branch);
    const first = st.preview !== url;
    updateTicket(key, { preview: url });
    if (first) {
      await postToTicket(key, 'ready', `👀 Preview of this PR (the running app, on your tailnet): ${url}`);
      sh('gh', ['pr', 'comment', String(st.pr), '--body', `Preview (Tailscale only): ${url}`]);
    } else {
      await refreshCard(key);
    }
    log(`  Preview: ${url}`);
  } catch (err) {
    log(`\x1b[33m  Preview not started:\x1b[0m ${err.message.split('\n')[0]}`);
  }
}

// Your approval: this script merges, not the AI. Waits for CI; refuses when CI failed.
async function merge(issue, action) {
  const key = issue.key;
  let pr = action.pr;
  if (!pr) {
    const list = JSON.parse(sh('gh', ['pr', 'list', '--state', 'open', '--search', `${key} in:title`, '--json', 'number']));
    pr = list[0]?.number;
  }
  if (!pr) {
    await say(key, 'info', `I could not find an open PR for ${key}, so nothing was merged.`);
    return true;
  }
  const view = JSON.parse(sh('gh', ['pr', 'view', String(pr), '--json', 'state,url,statusCheckRollup']));
  if (view.state === 'MERGED') return true;
  const checks = view.statusCheckRollup || [];
  if (checks.some((c) => ['FAILURE', 'CANCELLED', 'TIMED_OUT'].includes(c.conclusion))) {
    await say(key, 'ready', `CI failed on ${view.url}, so I did not merge. Tell me what to change, or fix CI and approve again.`);
    return true;
  }
  if (checks.some((c) => c.status && c.status !== 'COMPLETED')) {
    log('  CI is still running; I will merge when it passes.');
    return false;
  }
  sh('gh', ['pr', 'merge', String(pr), '--squash', '--delete-branch']);
  try {
    sh('git', ['switch', 'main']);
    sh('git', ['pull', '--ff-only']);
  } catch {
    // The merge is done; the local checkout can catch up later.
  }
  stopPreview(key);
  updateTicket(key, { preview: undefined });
  await move(key, 'Done');
  await say(key, 'done', `🚀 Merged ${view.url} on your approval. ${key} is Done.`);
  log(`\x1b[32m  Merged PR #${pr}, ${key} moved to Done.\x1b[0m`);
  return true;
}

// A new top-level message naming a ticket: it becomes the ticket's thread, and its text is read
// the same way as a reply in the thread.
async function mentionAction() {
  const messages = (await channelMessagesAfter(channelCursor)).filter((m) => approvers.has(m.user));
  for (const m of messages) {
    const key = m.text.match(KEY_RE)?.[1]?.toUpperCase();
    if (!key || seen.has(m.ts)) continue;
    let issue;
    try {
      issue = await getIssue(key);
    } catch {
      continue;
    }
    const st = readState()[key] || {};
    const status = issue.fields.status.name.toLowerCase();
    const asked = st.kind === 'question' && st.lastQuestion ? `Your earlier question was: ${oneLine(st.lastQuestion)} || ` : '';
    const text = `${asked}[Slack] ${oneLine(m.text)}`;
    const marker = `slack:${m.ts}`;
    let action;
    if (st.kind === 'ready' && APPROVE.test(m.text.replace(KEY_RE, ''))) action = { kind: 'approve', marker, pr: st.pr };
    else if (st.kind === 'ready' || (st.kind === 'question' && status === 'in review')) action = { kind: 'change', marker, command: `/revise ${key} Reply from the human: ${text}` };
    else if (st.kind === 'question') action = { kind: 'answer', marker, command: `/ticket ${key} Reply from the human: ${text}` };
    else if (st.kind === 'info') continue; // the agent is working on it; read this once it is done
    else action = { kind: 'new', marker, command: `/ticket ${key} Note from the human: ${text}` };
    return { issue, action, thread: m.ts, seenTs: m.ts };
  }
  return null;
}

async function tick() {
  let issues;
  try {
    issues = await search(
      `project = ${PROJECT} AND assignee = currentUser() AND status in ("To Do", "In Progress", "In Review") ORDER BY rank ASC, created ASC`,
    );
  } catch (err) {
    log(`\x1b[31mJira check failed:\x1b[0m ${err.message}`);
    return;
  }
  const state = readState();
  const work = [];
  for (const issue of issues) {
    const action = await nextAction(issue, state);
    if (action && !handled.has(`${issue.key}:${action.marker}`)) work.push({ issue, action });
  }
  const order = { approve: 0, answer: 1, change: 1, new: 2 };
  work.sort((a, b) => order[a.action.kind] - order[b.action.kind]);
  const mention = await mentionAction();
  if (mention) work.unshift(mention);
  if (work.length === 0) return;

  const { issue, action } = work[0];
  // Switch the ticket to the thread you started, so everything from now on stays there.
  if (work[0].thread && !DRY) {
    // Your message is the thread now; the card is posted into it as the first reply.
    updateTicket(issue.key, { thread: work[0].thread, card: undefined });
    seen.add(work[0].seenTs);
    updateTicket('_channel', { cursor: channelCursor, seen: [...seen].slice(-200) });
  }
  const what = { new: 'New ticket', answer: 'You answered on', change: 'Change requested on', approve: 'Approved:' }[action.kind];
  log(`\x1b[1m${what} ${issue.key}: ${issue.fields.summary}\x1b[0m`);
  if (action.note) log(`  “${action.note.slice(0, 160)}”`);
  if (DRY) {
    log(`  would ${action.kind === 'approve' ? 'merge the PR and move the ticket to Done' : `run: claude -p "${action.command.slice(0, 80)}"`}`);
    return;
  }
  if (!workingTreeClean()) {
    log('\x1b[31m  Waiting: the repo has uncommitted changes. Commit or stash them and I will continue.\x1b[0m');
    return;
  }

  if (action.kind === 'approve') {
    try {
      if (await merge(issue, action)) handled.add(`${issue.key}:${action.marker}`);
    } catch (err) {
      handled.add(`${issue.key}:${action.marker}`);
      log(`\x1b[31m  Merge failed:\x1b[0m ${err.message.split('\n')[0]}`);
      await say(issue.key, 'ready', `I could not merge: ${err.message.split('\n')[0].slice(0, 200)}`);
    }
    return;
  }

  handled.add(`${issue.key}:${action.marker}`);
  backToMain();
  const started = Date.now();
  log(`  running ${action.command.split(' Reply from')[0]}`);
  const { ok, result, code } = await runAgent(action.command);
  const mins = ((Date.now() - started) / 60000).toFixed(1);
  backToMain();
  if (ok) {
    log(`\x1b[32m  Done in ${mins} min.\x1b[0m ${String(result.result || '').split('\n')[0].slice(0, 160)}`);
    await refreshPreview(issue.key);
  } else {
    log(`\x1b[31m  The agent stopped without finishing (exit ${code}) after ${mins} min.\x1b[0m`);
    await say(issue.key, 'failed', `⚠️ I stopped on ${issue.key} without finishing (${mins} min). Nothing was merged. Reply here with more detail and I will try again.`);
  }
}

if (!DRY && workingTreeClean()) backToMain();
log(`Watching Jira ${PROJECT} for tickets assigned to you, and #agent-demo for your replies${DRY ? ' (dry run)' : ''}. Ctrl+C to stop.`);
if (!me) log('\x1b[33m  Could not find your Slack user; set DEMO_SLACK_APPROVERS to accept Slack replies.\x1b[0m');
let busy = false;
async function loop() {
  if (busy) return;
  busy = true;
  try {
    await tick();
  } catch (err) {
    log(`\x1b[31mCheck failed:\x1b[0m ${err.message}`);
  } finally {
    busy = false;
  }
}
// Bring back previews for PRs still waiting on you (after a restart or a reboot).
if (!DRY) {
  for (const [key, st] of Object.entries(readState())) {
    if (!key.startsWith('_') && st.kind === 'ready' && st.pr) await refreshPreview(key);
  }
}
await loop();
if (!ONCE) setInterval(loop, POLL_MS);
