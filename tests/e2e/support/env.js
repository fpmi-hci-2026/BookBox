import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const e2eRoot = path.resolve(here, '..');
export const projectRoot = path.resolve(e2eRoot, '..', '..');

// Поддерживаем локальный .env рядом с playwright.config.js (Node >= 22).
const envFile = path.join(e2eRoot, '.env');
if (existsSync(envFile) && typeof process.loadEnvFile === 'function') process.loadEnvFile(envFile);

export const baseURL = process.env.BASE_URL || 'http://127.0.0.1:8081';
export const apiURL = process.env.API_URL || 'http://127.0.0.1:3001/v1';
export const databaseURL = process.env.E2E_DATABASE_URL
  || 'postgresql://bookbox:local-bookbox@127.0.0.1:5433/bookbox';
export const loadBaseURL = process.env.LOAD_BASE_URL || 'http://127.0.0.1:3001';
