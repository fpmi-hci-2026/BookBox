import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const playwrightCli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');
const result = spawnSync(
  process.execPath,
  [playwrightCli, 'test', '--config=tests/e2e/playwright.config.js', '--project=chromium-desktop', '--grep=@demo-failure'],
  {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, INCLUDE_DEMO_FAILURE: '1' },
  },
);
process.exit(result.status ?? 1);
