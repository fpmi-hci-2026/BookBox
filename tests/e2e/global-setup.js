import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import { apiURL, baseURL, databaseURL, e2eRoot, projectRoot } from './support/env.js';

async function reachable(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitFor(url, attempts = 90) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (await reachable(url)) return;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Service did not become ready: ${url}`);
}

async function ensureStack() {
  if (process.env.E2E_SKIP_STACK === '1') return;
  if (await reachable(baseURL)) return;
  const result = spawnSync('docker', [
    'compose', '-f', 'deploy/lab9/compose.yml',
    'up', '-d', '--build', '--wait', '--wait-timeout', '240',
  ], { cwd: projectRoot, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`docker compose exited with code ${result.status}`);
}

async function prepareDatabase() {
  if (process.env.E2E_SKIP_DB_SETUP === '1') return;
  const client = new Client({ connectionString: databaseURL });
  await client.connect();
  try {
    await client.query(await readFile(new URL('./fixtures/catalog-seed.sql', import.meta.url), 'utf8'));
    await client.query(await readFile(new URL('./fixtures/reset.sql', import.meta.url), 'utf8'));
  } finally {
    await client.end();
  }
}

export default async function globalSetup() {
  await ensureStack();
  await waitFor(`${apiURL}/books?pageSize=1`);
  await waitFor(`${baseURL}/`);
  await prepareDatabase();
  const fixture = await readFile(new URL('./fixtures/catalog-seed.sql', import.meta.url), 'utf8');
  if (!fixture.includes('Тестовая книга 20')) throw new Error(`E2E fixture is missing in ${e2eRoot}`);
}
