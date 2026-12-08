#!/usr/bin/env node
/**
 * Быстрая проверка структуры HTML руководства: парность основных тегов и уникальность id.
 */

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const html = await readFile(path.join(root, 'docs/lab5/style-guide.html'), 'utf8');

const pairs = ['div', 'section', 'article', 'nav', 'main', 'header', 'footer', 'button', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'svg', 'a', 'ul', 'li', 'p', 'span'];
const problems = [];

for (const tag of pairs) {
  const open = (html.match(new RegExp(`<${tag}(\\s|>)`, 'g')) || []).length;
  const close = (html.match(new RegExp(`</${tag}>`, 'g')) || []).length;
  if (open !== close) problems.push(`<${tag}>: ${open} открыто, ${close} закрыто`);
}

const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);

if (problems.length || duplicates.length) {
  for (const problem of problems) console.error(problem);
  for (const id of new Set(duplicates)) console.error('Повторяющийся id:', id);
  process.exit(1);
}

console.log(`HTML OK: ${ids.length} уникальных id, основные теги парны`);
