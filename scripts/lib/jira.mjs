// Minimal Jira Cloud client shared by scripts/jira.mjs and the watcher. No dependencies.
import { setting } from './env.mjs';

// The agent only reads tickets and moves their status. It never comments: others read the tickets.
export const QUESTION_LABEL = 'agent-question';
export const FAILED_LABEL = 'agent-failed';

const base = setting('JIRA_BASE_URL').replace(/\/$/, '');
const auth = Buffer.from(`${setting('JIRA_EMAIL')}:${setting('JIRA_API_TOKEN')}`).toString('base64');

export const browseUrl = (key) => `${base}/browse/${key}`;

export async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { Authorization: `Basic ${auth}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Jira ${res.status} on ${method} ${path}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

// Atlassian Document Format to plain text.
export function plain(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text;
  if (node.type === 'hardBreak') return '\n';
  const inner = (node.content || []).map(plain).join('');
  if (node.type === 'listItem') return `- ${inner.trim()}\n`;
  if (['paragraph', 'heading', 'codeBlock'].includes(node.type)) return `${inner}\n\n`;
  return inner;
}

export async function getIssue(key) {
  return call('GET', `/rest/api/3/issue/${key}?fields=summary,status,issuetype,description,comment,labels,assignee`);
}

export async function search(jql, max = 20) {
  const q = new URLSearchParams({ jql, fields: 'summary,status,labels,comment,assignee', maxResults: String(max) });
  const r = await call('GET', `/rest/api/3/search/jql?${q}`);
  return r.issues || [];
}

export async function move(key, status) {
  const issue = await call('GET', `/rest/api/3/issue/${key}?fields=status`);
  if (issue.fields.status.name.toLowerCase() === status.toLowerCase()) return `${key} is already in ${issue.fields.status.name}`;
  const { transitions } = await call('GET', `/rest/api/3/issue/${key}/transitions`);
  const t = transitions.find((x) => (x.to?.name || x.name).toLowerCase() === status.toLowerCase() || x.name.toLowerCase() === status.toLowerCase());
  if (!t) throw new Error(`No move to "${status}". Options: ${transitions.map((x) => x.to?.name || x.name).join(', ')}`);
  await call('POST', `/rest/api/3/issue/${key}/transitions`, { transition: { id: t.id } });
  return `${key} moved to ${t.to?.name || t.name}`;
}

export async function label(key, name, add = true) {
  await call('PUT', `/rest/api/3/issue/${key}`, { update: { labels: [add ? { add: name } : { remove: name }] } });
  return `${key} label ${add ? 'added' : 'removed'}: ${name}`;
}

export async function unassign(key) {
  await call('PUT', `/rest/api/3/issue/${key}/assignee`, { accountId: null });
}

export function formatIssue(i) {
  const f = i.fields;
  const lines = [
    `${i.key}  [${f.issuetype?.name}]  ${f.status.name}${f.labels?.length ? `  labels: ${f.labels.join(', ')}` : ''}`,
    `${f.summary}\n${browseUrl(i.key)}\n`,
    plain(f.description).trim() || '(no description)',
  ];
  for (const c of f.comment?.comments || []) {
    lines.push(`\n--- comment by ${c.author.displayName}, ${new Date(c.created).toLocaleString('en-IN')}\n${plain(c.body).trim()}`);
  }
  return lines.join('\n');
}
