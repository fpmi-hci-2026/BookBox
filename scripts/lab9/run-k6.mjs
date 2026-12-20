import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const image = process.env.K6_IMAGE || 'grafana/k6:0.54.0';
const baseUrl = process.env.LOAD_BASE_URL || 'http://host.docker.internal:3001';
const summary = process.env.LOAD_SUMMARY_PATH || 'tests/load/k6-summary.json';

const result = spawnSync(
  'docker',
  [
    'run', '--rm',
    '--add-host=host.docker.internal:host-gateway',
    '-v', `${root}:/work`,
    '-w', '/work',
    '-e', `LOAD_BASE_URL=${baseUrl}`,
    '-e', `LOAD_SUMMARY_PATH=${summary}`,
    '-e', `LOAD_RATE=${process.env.LOAD_RATE || 5}`,
    '-e', `LOAD_DURATION=${process.env.LOAD_DURATION || '15s'}`,
    image,
    'run', 'tests/load/books-smoke.js',
  ],
  { cwd: root, stdio: 'inherit' },
);
process.exit(result.status ?? 1);
