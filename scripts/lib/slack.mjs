// Slack client for the agent: one thread per ticket in #agent-demo. No dependencies.
import { setting } from './env.mjs';

const token = setting('DEMO_SLACK_TOKEN', { required: false }) || setting('SLACK_BOT_TOKEN', { required: false });

async function api(method, params = {}, post = false) {
  if (!token) return { ok: false, error: 'no_token' };
  const res = post
    ? await fetch(`https://slack.com/api/${method}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(params),
      })
    : await fetch(`https://slack.com/api/${method}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
  return res.json();
}

let channelCache;
export async function channel() {
  if (channelCache !== undefined) return channelCache;
  channelCache = setting('DEMO_SLACK_CHANNEL', { required: false }) || '';
  let cursor = '';
  while (!channelCache) {
    const data = await api('conversations.list', { types: 'public_channel,private_channel', exclude_archived: 'true', limit: '200', cursor });
    if (!data.ok) break;
    channelCache = data.channels.find((c) => c.name === 'agent-demo' && c.is_member)?.id || '';
    cursor = data.response_metadata?.next_cursor || '';
    if (!cursor) break;
  }
  return channelCache;
}

export async function post(text, thread) {
  const ch = await channel();
  if (!ch) return { ok: false, error: 'no #agent-demo channel with the bot in it' };
  return api('chat.postMessage', { channel: ch, text, thread_ts: thread, unfurl_links: false }, true);
}

// Replies in a thread after `afterTs`, from people (not bots).
export async function repliesAfter(thread, afterTs) {
  const ch = await channel();
  if (!ch || !thread) return [];
  const data = await api('conversations.replies', { channel: ch, ts: thread, oldest: afterTs, limit: '100' });
  if (!data.ok) return [];
  return (data.messages || []).filter((m) => Number(m.ts) > Number(afterTs) && !m.bot_id && !m.subtype);
}

export async function reactionsOn(ts) {
  const ch = await channel();
  if (!ch || !ts) return [];
  const data = await api('reactions.get', { channel: ch, timestamp: ts });
  return data.ok ? data.message?.reactions || [] : [];
}

export async function userIdByEmail(email) {
  const data = await api('users.lookupByEmail', { email });
  return data.ok ? data.user.id : '';
}

// Top-level messages in the channel after `afterTs`, from people (not bots), oldest first.
export async function channelMessagesAfter(afterTs) {
  const ch = await channel();
  if (!ch) return [];
  const data = await api('conversations.history', { channel: ch, oldest: afterTs, limit: '100' });
  if (!data.ok) return [];
  return (data.messages || [])
    .filter((m) => Number(m.ts) > Number(afterTs) && !m.bot_id && !m.subtype && (!m.thread_ts || m.thread_ts === m.ts))
    .reverse();
}

export async function update(ts, text) {
  const ch = await channel();
  if (!ch) return { ok: false, error: 'no channel' };
  return api('chat.update', { channel: ch, ts, text }, true);
}
