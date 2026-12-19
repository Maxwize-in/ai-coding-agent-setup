// What the agent has said about each ticket, kept on this laptop only (.agent/state.json, gitignored).
// { "DEMO-2": { "thread": "<slack ts>", "kind": "question|ready|failed|info", "at": "<slack ts of that message>", "pr": 3 } }
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../../.agent/', import.meta.url);
const file = new URL('state.json', dir);

export function readState() {
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

export function updateTicket(key, patch) {
  const state = readState();
  state[key] = { ...state[key], ...patch };
  if (patch === null) delete state[key];
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(state, null, 2));
  return state[key];
}

export function forgetTicket(key) {
  const state = readState();
  delete state[key];
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(state, null, 2));
}
