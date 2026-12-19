#!/usr/bin/env node
// PreToolUse hook: blocks risky shell commands before they run.
// Exit code 2 blocks the command and shows the reason to the agent.
import { execSync } from 'node:child_process';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
const cmd = JSON.parse(raw || '{}').tool_input?.command || '';

const rules = [
  [/\bgh\s+pr\s+merge\b/, 'Merging is for a human reviewer, not the agent.'],
  [/\bgit\s+(reset\s+--hard|clean\s+-[a-z]*f|branch\s+-D)\b/, 'Destructive git command blocked.'],
  [/\brm\s+-[a-z]*r[a-z]*f|\brm\s+-[a-z]*f[a-z]*r/, 'rm -rf is blocked.'],
  [/(^|[\s'"/])\.env(\s|$|['"])/, 'The agent may not read or change .env files.'],
  [/\b(curl|wget)\b[^|]*\|\s*(sh|bash|zsh)\b/, 'Piping a download into a shell is blocked.'],
  [/\bnpm\s+(i|install|add)\s+\S/, 'New dependencies need a human decision.'],
  [/\bjira\s+(comment|create|assign)\b|atlassian\.net\/rest\/api\/\d\/issue\/\S*\/comment/, 'The agent does not write on Jira. Talk in Slack with scripts/slack.mjs.'],
];

// Check every argument of every `git push` in the command.
for (const m of cmd.matchAll(/\bgit\s+push\b([^\n;&|]*)/g)) {
  for (const arg of m[1].trim().split(/\s+/).filter(Boolean)) {
    if (/^(-f|--force.*|--mirror|--delete|-d)$/.test(arg) || arg.startsWith('+')) {
      rules.unshift([/./, 'Force push and branch deletion are not allowed.']);
    } else if (/(^|[:/])(main|master)$/.test(arg)) {
      rules.unshift([/./, 'Pushing to main is not allowed. Push a branch and open a PR.']);
    }
  }
}

if (/\bgit\s+push\b/.test(cmd)) {
  let branch = '';
  try { branch = execSync('git branch --show-current', { encoding: 'utf8' }).trim(); } catch {}
  if (['main', 'master'].includes(branch)) rules.unshift([/./, 'You are on main. Create a branch first.']);
}

for (const [pattern, reason] of rules) {
  if (pattern.test(cmd)) {
    console.error(`Blocked by guard hook: ${reason}`);
    process.exit(2);
  }
}
