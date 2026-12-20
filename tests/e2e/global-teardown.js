import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { databaseURL, projectRoot } from './support/env.js';

export default async function globalTeardown() {
  if (process.env.E2E_SKIP_DB_SETUP !== '1') {
    const client = new Client({ connectionString: databaseURL });
    await client.connect();
    try {
      await client.query(await readFile(new URL('./fixtures/reset.sql', import.meta.url), 'utf8'));
    } finally {
      await client.end();
    }
  }
  if ((process.env.CI === 'true' || process.env.CI === '1') && process.env.E2E_KEEP_STACK !== '1') {
    spawnSync('docker', ['compose', '-f', 'deploy/lab9/compose.yml', 'down', '--volumes', '--remove-orphans'], {
      cwd: projectRoot,
      stdio: 'inherit',
    });
  }
}
