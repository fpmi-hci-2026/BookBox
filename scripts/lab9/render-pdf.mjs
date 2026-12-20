#!/usr/bin/env node
/**
 * Dependency-free Markdown -> HTML -> PDF renderer for BookBox reports.
 * Usage:
 *   node scripts/lab9/render-pdf.mjs <input.md> <output.pdf> [--mode=report|slides] [--html=<out.html>]
 */
import { readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--'));
const output = args.filter((a) => !a.startsWith('--'))[1];
if (!input || !output) {
  console.error('Usage: node scripts/lab9/render-pdf.mjs <input.md> <output.pdf> [--mode=report|slides] [--html=<out.html>]');
  process.exit(1);
}
const modeArg = args.find((a) => a.startsWith('--mode='));
const mode = modeArg ? modeArg.split('=')[1] : 'report';
const htmlArg = args.find((a) => a.startsWith('--html='));
const htmlOut = htmlArg ? htmlArg.split('=')[1] : null;

const inputPath = path.resolve(input);
const outputPath = path.resolve(output);
const baseDir = path.dirname(inputPath);
const markdown = (await readFile(inputPath, 'utf8')).replace(/\r\n/g, '\n');

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function dataUri(src) {
  if (/^(https?:|data:)/i.test(src)) return src;
  const clean = decodeURIComponent(src.replace(/^<|>$/g, ''));
  const file = path.resolve(baseDir, clean);
  const ext = path.extname(file).toLowerCase();
  const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.webp': 'image/webp' }[ext] || 'application/octet-stream';
  try {
    const buf = await readFile(file);
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return src;
  }
}

async function renderInline(text) {
  const tokens = [];
  const put = (html) => {
    const key = `\u0000${tokens.length}\u0000`;
    tokens.push(html);
    return key;
  };
  let value = String(text);

  // Linked images first: [![alt](img)](url)
  const linkedImages = [...value.matchAll(/\[!\[([^\]]*)\]\(([^)\s]+)\)\]\(([^)]+)\)/g)];
  for (const m of linkedImages) {
    value = value.replace(m[0], put(`<img src="${await dataUri(m[2])}" alt="${escapeHtml(m[1])}">`));
  }
  // Standalone images: ![alt](src)
  const images = [...value.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)];
  for (const m of images) {
    value = value.replace(m[0], put(`<img src="${await dataUri(m[2])}" alt="${escapeHtml(m[1])}">`));
  }
  // Inline code
  value = value.replace(/`([^`]+)`/g, (_, code) => put(`<code>${escapeHtml(code)}</code>`));
  // Links
  value = value.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => put(`<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`));
  // Auto-link plain URLs
  value = value.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, pre, url) => `${pre}${put(`<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`)}`);

  value = escapeHtml(value);
  value = value.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  value = value.replace(/(?<![\w*])\*([^*\n]+)\*(?![\w*])/g, '<em>$1</em>');
  value = value.replace(/(?<![\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu, '<em>$1</em>');
  value = value.replace(/&lt;br\s*\/?&gt;/gi, '<br>');
  value = value.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);
  return value;
}

function splitTableRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

async function parseBlocks(lines) {
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    if (line.trimStart().startsWith('<!--')) {
      while (i < lines.length && !lines[i].includes('-->')) i += 1;
      if (i < lines.length) i += 1;
      continue;
    }
    if (/^```/.test(line.trim())) {
      const lang = line.trim().slice(3).trim();
      const code = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) { code.push(lines[i]); i += 1; }
      i += 1;
      html.push(`<pre class="code${lang ? ` lang-${escapeHtml(lang)}` : ''}"><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      html.push(`<h${level}>${await renderInline(heading[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const quoted = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { quoted.push(lines[i].replace(/^>\s?/, '')); i += 1; }
      html.push(`<blockquote>${await parseBlocks(quoted)}</blockquote>`);
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) { html.push('<hr>'); i += 1; continue; }
    // Table
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])) {
      const header = splitTableRow(line);
      const align = splitTableRow(lines[i + 1]).map((cell) => {
        const left = cell.startsWith(':');
        const right = cell.endsWith(':');
        return left && right ? 'center' : right ? 'right' : 'left';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      let table = '<table><thead><tr>';
      for (let idx = 0; idx < header.length; idx += 1) {
        table += `<th style="text-align:${align[idx] || 'left'}">${await renderInline(header[idx])}</th>`;
      }
      table += '</tr></thead><tbody>';
      for (const row of rows) {
        table += '<tr>';
        for (let idx = 0; idx < header.length; idx += 1) {
          table += `<td style="text-align:${align[idx] || 'left'}">${await renderInline(row[idx] || '')}</td>`;
        }
        table += '</tr>';
      }
      table += '</tbody></table>';
      html.push(table);
      continue;
    }
    // Lists
    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items = [];
      while (i < lines.length && (/^\s*[-*+]\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i]))) {
        const itemLines = [lines[i].replace(/^\s*(?:[-*+]|\d+\.)\s+/, '')];
        i += 1;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*(?:[-*+]|\d+\.)\s+/.test(lines[i])) {
          itemLines.push(lines[i].trim());
          i += 1;
        }
        items.push(`<li>${await renderInline(itemLines.join(' '))}</li>`);
      }
      html.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    // Paragraph
    const para = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !/^(#{1,6})\s|^```|^>\s?|^\s*[-*+]\s+|^\s*\d+\.\s+/.test(lines[i]) && !(lines[i].includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?/.test(lines[i + 1]))) {
      para.push(lines[i]);
      i += 1;
    }
    html.push(`<p>${await renderInline(para.join(' '))}</p>`);
  }
  return html.join('\n');
}

let bodyHtml;
if (mode === 'slides') {
  const sections = markdown.split(/^## /m);
  let titlePart = sections.shift();
  let out = '';
  if (!titlePart.trim()) {
    // Документ начинается сразу с первого слайда — он становится титульным.
    titlePart = sections.shift();
    out += `<section class="slide slide-title">${await parseBlocks(('## ' + titlePart).split('\n'))}</section>`;
  } else {
    out += `<section class="slide slide-title">${await parseBlocks(titlePart.split('\n'))}</section>`;
  }
  for (const section of sections) {
    const lines = [`## ${section}`.split('\n')[0], ...section.split('\n').slice(1)];
    out += `<section class="slide">${await parseBlocks(lines)}</section>`;
  }
  bodyHtml = out;
} else {
  bodyHtml = await parseBlocks(markdown.split('\n'));
}

const reportCss = `
  @page { size: A4; margin: 18mm 16mm 20mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', 'DejaVu Sans', Arial, sans-serif; font-size: 10.4pt; line-height: 1.5; color: #1c2b2d; margin: 0; }
  h1 { font-family: Georgia, 'Times New Roman', 'DejaVu Serif', serif; font-size: 22pt; color: #24494D; margin: 0 0 10pt; line-height: 1.2; }
  h2 { font-family: Georgia, 'Times New Roman', 'DejaVu Serif', serif; font-size: 15pt; color: #2F5D62; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5pt solid #B08D57; page-break-after: avoid; }
  h3 { font-size: 12pt; color: #24494D; margin: 12pt 0 4pt; page-break-after: avoid; }
  h4 { font-size: 10.5pt; color: #2F5D62; margin: 10pt 0 3pt; page-break-after: avoid; }
  p { margin: 4pt 0 6pt; text-align: justify; }
  ul, ol { margin: 4pt 0 7pt; padding-left: 16pt; }
  li { margin: 2pt 0; }
  a { color: #2F5D62; text-decoration: none; }
  code { font-family: 'Cascadia Mono', 'DejaVu Sans Mono', Consolas, monospace; font-size: 8.8pt; background: #f3efe6; padding: 0.5pt 2.5pt; border-radius: 2pt; color: #24494D; }
  pre.code { background: #f7f4ee; border: 0.6pt solid #ddd5c5; border-left: 2.5pt solid #B08D57; border-radius: 3pt; padding: 6pt 8pt; font-size: 8.4pt; line-height: 1.38; white-space: pre-wrap; word-break: break-word; page-break-inside: avoid; margin: 5pt 0 8pt; }
  pre.code code { background: none; padding: 0; font-size: inherit; color: #1c2b2d; }
  table { width: 100%; border-collapse: collapse; margin: 5pt 0 9pt; font-size: 8.8pt; line-height: 1.35; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th { background: #2F5D62; color: #fff; font-weight: 600; padding: 4pt 5pt; border: 0.5pt solid #2F5D62; vertical-align: top; }
  td { padding: 3.5pt 5pt; border: 0.5pt solid #d8d2c4; vertical-align: top; }
  tbody tr:nth-child(even) td { background: #faf8f3; }
  blockquote { margin: 6pt 0; padding: 6pt 9pt; background: #f7f4ee; border-left: 3pt solid #B08D57; color: #3c4b4d; }
  blockquote p { margin: 0 0 3pt; text-align: left; }
  hr { border: none; border-top: 0.6pt solid #d8d2c4; margin: 10pt 0; }
  img { max-width: 100%; max-height: 190mm; object-fit: contain; display: block; margin: 6pt auto; page-break-inside: avoid; }
  p img { margin: 4pt auto; }
  h2 + p img, p > img:only-child { max-height: 165mm; }
  strong { color: #16282a; }
`;

const slidesCss = `
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', 'DejaVu Sans', Arial, sans-serif; font-size: 11pt; line-height: 1.4; color: #1c2b2d; margin: 0; background: #fff; }
  section.slide { width: 297mm; height: 208mm; padding: 12mm 15mm 11mm; page-break-after: always; position: relative; overflow: hidden; border-bottom: 4pt solid #B08D57; background: #fff; }
  section.slide:last-child { page-break-after: auto; }
  section.slide::before { content: 'BookBox · ПЧМИ · ЛР № 1–9'; position: absolute; top: 4.5mm; right: 15mm; font-size: 8pt; letter-spacing: 0.4pt; color: #8a8f8c; }
  section.slide h2 { font-family: Georgia, 'Times New Roman', serif; font-size: 20pt; color: #24494D; margin: 2mm 0 4mm; padding-bottom: 2.2mm; border-bottom: 2pt solid #B08D57; }
  section.slide h3 { font-size: 13pt; color: #2F5D62; margin: 2.5mm 0 1.2mm; }
  section.slide p { margin: 1.6mm 0; }
  section.slide ul, section.slide ol { margin: 1.6mm 0; padding-left: 6mm; }
  section.slide li { margin: 0.8mm 0; }
  section.slide table { width: 100%; border-collapse: collapse; margin: 2mm 0; font-size: 9pt; line-height: 1.3; }
  section.slide th { background: #2F5D62; color: #fff; padding: 1.6mm 2.2mm; border: 0.5pt solid #2F5D62; vertical-align: top; text-align: left; }
  section.slide td { padding: 1.4mm 2.2mm; border: 0.5pt solid #d8d2c4; vertical-align: top; }
  section.slide tbody tr:nth-child(even) td { background: #faf8f3; }
  section.slide img { max-width: 100%; max-height: 96mm; object-fit: contain; display: block; margin: 1.5mm auto; }
  section.slide p img { max-height: 96mm; }
  section.slide blockquote { margin: 2mm 0; padding: 2.5mm 4mm; background: #f7f4ee; border-left: 3pt solid #B08D57; }
  section.slide code { font-family: 'Cascadia Mono', Consolas, monospace; font-size: 9pt; background: #f3efe6; padding: 0.3mm 1mm; border-radius: 1mm; color: #24494D; }
  section.slide pre.code { background: #f7f4ee; border-left: 3pt solid #B08D57; padding: 3mm 4mm; font-size: 9pt; white-space: pre-wrap; border-radius: 1.5mm; }
  section.slide a { color: #2F5D62; text-decoration: none; }
  section.slide strong { color: #16282a; }
  section.slide-title { background: linear-gradient(135deg, #2F5D62 0%, #24494D 100%); color: #F7F4EE; border-bottom: none; display: flex; flex-direction: column; justify-content: center; }
  section.slide-title::before { color: #d9cfbd; }
  section.slide-title h1 { font-family: Georgia, 'Times New Roman', serif; font-size: 38pt; color: #F7F4EE; margin: 0 0 6mm; line-height: 1.1; }
  section.slide-title h2 { font-family: Georgia, 'Times New Roman', serif; font-size: 26pt; color: #F7F4EE; border-bottom-color: #B08D57; margin: 2mm 0 5mm; }
  section.slide-title p { font-size: 14pt; margin: 1.5mm 0; text-align: left; }
  section.slide-title ul { font-size: 13pt; margin-top: 6mm; }
  section.slide-title strong { color: #B08D57; }
  section.slide-title a { color: #F7F4EE; text-decoration: underline; }
`;

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>${escapeHtml(path.basename(input))}</title>
<style>${mode === 'slides' ? slidesCss : reportCss}</style>
</head>
<body>${bodyHtml}</body>
</html>`;

if (htmlOut) {
  await writeFile(path.resolve(htmlOut), html, 'utf8');
}

const tmpHtml = path.join(baseDir, `.render-${process.pid}.html`);
await writeFile(tmpHtml, html, 'utf8');
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmpHtml).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const pdf = await page.pdf({
    path: outputPath,
    format: 'A4',
    landscape: mode === 'slides',
    printBackground: true,
    preferCSSPageSize: true,
    margin: mode === 'slides' ? undefined : { top: '18mm', bottom: '20mm', left: '16mm', right: '16mm' },
    displayHeaderFooter: mode !== 'slides',
    headerTemplate: '<div></div>',
    footerTemplate: '<div style="width:100%;font-size:8px;color:#7a8583;padding:0 16mm;display:flex;justify-content:space-between;"><span>BookBox · ПЧМИ · ЛР № 1–9</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
  });
  console.log(`PDF written: ${outputPath} (${pdf.length} bytes)`);
} finally {
  await browser.close();
  await rm(tmpHtml, { force: true });
}
