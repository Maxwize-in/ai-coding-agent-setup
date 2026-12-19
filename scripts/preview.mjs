#!/usr/bin/env node
// Local PR previews on your tailnet (see scripts/lib/previews.mjs). The watcher runs these for you.
//   node scripts/preview.mjs start DEMO-2 DEMO-2-search-filter-members
//   node scripts/preview.mjs stop DEMO-2
import { startPreview, stopPreview } from './lib/previews.mjs';

const [cmd, key, branch] = process.argv.slice(2);
try {
  if (cmd === 'start' && key && branch) console.log(await startPreview(key, branch));
  else if (cmd === 'stop' && key) {
    stopPreview(key);
    console.log(`Preview for ${key} stopped`);
  } else {
    console.error('Usage: preview.mjs start KEY BRANCH | stop KEY');
    process.exit(2);
  }
} catch (err) {
  console.error(`Preview failed: ${err.message}`);
  process.exit(1);
}
