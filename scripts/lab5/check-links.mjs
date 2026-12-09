#!/usr/bin/env node
/**
 * Проверка внутренних markdown-ссылок и якорей. По умолчанию проверяет документацию ЛР5.
 */

import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const lab5Files = [
  'docs/lab5.md',
  'docs/index.md',
  'docs/README.md',
  'docs/lab5/style-guide.md',
  'docs/lab5/style-guide-web.md',
  'docs/lab5/style-guide-mobile.md',
];
const requestedFiles = process.argv.slice(2);
const files = requestedFiles.length ? requestedFiles : lab5Files;

/** GitHub-якорь: нижний регистр, пунктуация удаляется, пробелы становятся дефисами. */
function slug(text) {
  return text
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_~]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-');
}

const headingCache = new Map();
async function anchorsFor(file) {
  if (headingCache.has(file)) return headingCache.get(file);
  const text = await readFile(file, 'utf8');
  const anchors = new Set();
  for (const line of text.split(/\r?\n/)) {
    const match = /^#{1,6}\s+(.*)$/.exec(line);
    if (match) anchors.add(slug(match[1]));
  }
  headingCache.set(file, anchors);
  return anchors;
}

const missing = [];
const badAnchors = [];
let checked = 0;

for (const rel of files) {
  const abs = path.join(root, rel);
  const text = await readFile(abs, 'utf8');
  const links = [...text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1].trim());
  for (const link of links) {
    if (/^(https?:|mailto:|tel:)/.test(link)) continue;
    // Методические указания лежат в LMS, в репозиторий не входят.
    if (link.includes('/labs/')) continue;

    const [target, fragment] = link.split('#');
    if (!target) continue;

    checked += 1;
    const targetAbs = path.resolve(path.dirname(abs), target);
    try {
      await access(targetAbs);
    } catch {
      missing.push(`${rel} -> ${link}`);
      continue;
    }

    if (fragment && targetAbs.endsWith('.md')) {
      const anchors = await anchorsFor(targetAbs);
      if (!anchors.has(decodeURIComponent(fragment).toLowerCase())) {
        badAnchors.push(`${rel} -> ${link}`);
      }
    }
  }
}

if (missing.length || badAnchors.length) {
  for (const item of missing) console.error('Нет файла:', item);
  for (const item of badAnchors) console.error('Нет якоря:', item);
  process.exit(1);
}

console.log(`Ссылки OK: ${checked} внутренних ссылок и якорей в ${files.length} файлах`);
