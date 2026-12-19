// Reads a setting from, in order: the environment, a local .env file, then
// (macOS/Linux) your login shell, so tokens can stay in ~/.zshrc.
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const dotenv = {};
const envPath = new URL('../../.env', import.meta.url);
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) dotenv[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

function fromShell(name) {
  if (process.platform === 'win32') return '';
  const shell = process.env.SHELL || '/bin/zsh';
  try {
    return execFileSync(shell, ['-ic', `printenv ${name}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 10_000,
    }).trim();
  } catch {
    return '';
  }
}

export function setting(name, { required = true } = {}) {
  const value = process.env[name] || dotenv[name] || fromShell(name);
  if (!value && required) {
    console.error(`Missing ${name}. Set it in your shell or in .env (see .env.example).`);
    process.exit(2);
  }
  return value;
}
