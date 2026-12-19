// Local PR previews: each ticket's branch runs as the app on its own port, shared on your tailnet.
//   DEMO-2 -> port 5202 -> https://<this-mac>.<tailnet>.ts.net:5202 (tailnet only, never public)
// The branch is checked out in its own folder (~/.agent-demo-previews/DEMO-2), so your main checkout
// is not touched. When the PR gets new commits the folder moves to them and the page reloads by itself.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const root = new URL('../..', import.meta.url).pathname;
const home = path.join(homedir(), '.agent-demo-previews');
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

export const portFor = (key) => 5200 + (Number(key.split('-')[1]) % 800);

function tailnetHost() {
  try {
    return JSON.parse(run('tailscale', ['status', '--json'])).Self.DNSName.replace(/\.$/, '');
  } catch {
    return '';
  }
}

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitForPort(port, ms = 20_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const res = await fetch(`http://localhost:${port}/`);
      if (res.ok) return true;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

// Starts (or moves to the latest commit) the preview for a ticket's branch. Returns the tailnet URL.
export async function startPreview(key, branch) {
  const dir = path.join(home, key);
  const pidFile = path.join(home, `${key}.pid`);
  const port = portFor(key);
  mkdirSync(home, { recursive: true });

  run('git', ['fetch', '--quiet', 'origin', branch]);
  const sha = run('git', ['rev-parse', `origin/${branch}`]);
  if (existsSync(dir)) {
    run('git', ['checkout', '--quiet', '--detach', sha], dir);
  } else {
    run('git', ['worktree', 'add', '--quiet', '--detach', dir, sha]);
    symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'));
  }

  const pid = existsSync(pidFile) ? Number(readFileSync(pidFile, 'utf8')) : 0;
  if (!pid || !alive(pid)) {
    const out = openSync(path.join(home, `${key}.log`), 'a');
    const child = spawn(path.join(root, 'node_modules/.bin/vite'), ['--port', String(port), '--strictPort'], {
      cwd: dir,
      detached: true, // keeps running if the watcher restarts; stopped on merge or reset
      stdio: ['ignore', out, out],
    });
    child.unref();
    writeFileSync(pidFile, String(child.pid));
  }
  if (!(await waitForPort(port))) throw new Error(`preview for ${key} did not start on port ${port}`);

  let host = '';
  try {
    run('tailscale', ['serve', '--bg', `--https=${port}`, `http://localhost:${port}`]); // tailnet only, never public
    host = tailnetHost();
  } catch {} // no Tailscale: the preview stays on this laptop

  return host ? `https://${host}:${port}` : `http://localhost:${port}`;
}

export function stopPreview(key) {
  const dir = path.join(home, key);
  const pidFile = path.join(home, `${key}.pid`);
  const port = portFor(key);
  if (existsSync(pidFile)) {
    const pid = Number(readFileSync(pidFile, 'utf8'));
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // already gone
    }
    rmSync(pidFile, { force: true });
  }
  try {
    run('tailscale', ['serve', `--https=${port}`, 'off']);
  } catch {
    // nothing was served on that port
  }
  if (existsSync(dir)) {
    try {
      run('git', ['worktree', 'remove', '--force', dir]);
    } catch {
      rmSync(dir, { recursive: true, force: true });
      run('git', ['worktree', 'prune']);
    }
  }
}
