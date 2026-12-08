#!/usr/bin/env node
/**
 * Проверка руководства по стилям ЛР5: локальные ссылки, иконки и токены.
 */

import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = path.join(root, 'docs/lab5');
const htmlPath = path.join(dir, 'style-guide.html');

const html = await readFile(htmlPath, 'utf8');
const icons = await readFile(path.join(dir, 'icons.svg'), 'utf8');
const tokens = JSON.parse(await readFile(path.join(dir, 'tokens.json'), 'utf8'));

const localRefs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)]
  .map((match) => match[1])
  .filter((ref) => !/^(#|https?:|mailto:|tel:)/.test(ref))
  .map((ref) => ref.split(/[?#]/)[0])
  .filter(Boolean);

const missingRefs = [];
for (const ref of new Set(localRefs)) {
  try {
    await access(path.join(dir, ref));
  } catch {
    // GitHub Pages publishes Markdown documentation at the corresponding .html URL.
    if (path.extname(ref) === '.html') {
      try {
        await access(path.join(dir, ref.replace(/\.html$/, '.md')));
        continue;
      } catch {
        // Report the requested URL when its Markdown source is missing.
      }
    }
    missingRefs.push(ref);
  }
}

const iconRefs = [...html.matchAll(/<use href="#([^"]+)"/g)].map((match) => match[1]);
const missingIcons = [...new Set(iconRefs)].filter((id) => !icons.includes(`id="${id}"`));

const requiredColors = ['#2F5D62', '#B08D57', '#F7F4EE', '#1F2937'];
const tokenColors = JSON.stringify(tokens.color);
const missingColors = requiredColors.filter((color) => !tokenColors.includes(color));

const requiredSections = ['brand', 'color', 'type', 'layout', 'components', 'icons', 'a11y', 'platforms'];
const missingSections = requiredSections.filter((id) => !html.includes(`id="${id}"`));

// Копии ассетов в docs/lab5 нужны для автономной работы страницы на GitHub Pages.
// Они должны совпадать с исходниками из mockups, иначе руководство разойдётся с макетами.
const syncedAssets = [
  'fonts.css',
  'tokens.css',
  'components.css',
  'hifi.css',
  'mobile.css',
  'icons.svg',
];
const driftedAssets = [];
for (const asset of syncedAssets) {
  const [copy, source] = await Promise.all([
    readFile(path.join(dir, asset), 'utf8'),
    readFile(path.join(root, 'mockups', asset), 'utf8'),
  ]);
  if (copy.replace(/\r\n/g, '\n') !== source.replace(/\r\n/g, '\n')) driftedAssets.push(asset);
}

if (missingRefs.length || missingIcons.length || missingColors.length || missingSections.length || driftedAssets.length) {
  if (missingRefs.length) console.error('Нет файлов:', missingRefs.join(', '));
  if (missingIcons.length) console.error('Нет иконок:', missingIcons.join(', '));
  if (missingColors.length) console.error('Нет цветов в tokens.json:', missingColors.join(', '));
  if (missingSections.length) console.error('Нет секций:', missingSections.join(', '));
  if (driftedAssets.length) console.error('Копии расходятся с mockups:', driftedAssets.join(', '));
  process.exit(1);
}

console.log(
  `Style guide OK: ${new Set(localRefs).size} local assets, ` +
    `${new Set(iconRefs).size} icons, ${requiredSections.length} sections, ` +
    `${requiredColors.length} brand colors`,
);
