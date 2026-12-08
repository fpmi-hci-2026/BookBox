#!/usr/bin/env node
/**
 * Сборка Swagger-артефактов BookBox для CI и GitHub Pages.
 *
 *   npm run build:docs
 *
 * Скрипт проверяет базовую структуру OpenAPI, локальные $ref, копирует
 * контракт и Swagger UI в dist/ и формирует манифест сборки.
 */

import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const specPath = path.join(root, 'docs/lab4/openapi.yaml');
const uiPath = path.join(root, 'docs/lab4/api.html');
const dist = path.join(root, 'dist');

function fail(message) {
  console.error(`Swagger build failed: ${message}`);
  process.exit(1);
}

const spec = await readFile(specPath, 'utf8');

if (!/^openapi:\s*3\.0\.3\s*$/m.test(spec)) {
  fail('ожидается OpenAPI 3.0.3');
}
if (!/^info:\s*$/m.test(spec) || !/^\s+title:\s*\S+/m.test(spec)) {
  fail('в контракте нет info.title');
}
if (!/^paths:\s*$/m.test(spec)) {
  fail('в контракте нет секции paths');
}

const pathMatches = [...spec.matchAll(/^ {2}\/[^\s:]*:\s*$/gm)];
const operationMatches = [...spec.matchAll(/^ {4}(get|post|put|patch|delete):\s*$/gm)];
if (pathMatches.length === 0) fail('не найдено ни одного маршрута');
if (operationMatches.length === 0) fail('не найдено ни одной операции');

const componentsBlock = spec.split(/^components:\s*$/m)[1] || '';
const schemasStart = componentsBlock.search(/^ {2}schemas:\s*$/m);
const schemasSection =
  schemasStart === -1
    ? ''
    : componentsBlock
        .slice(schemasStart)
        .replace(/^ {2}schemas:\s*\n/, '')
        .split(/^ {2}[a-zA-Z]+:\s*$/m)[0];
const definedSchemas = new Set(
  [...schemasSection.matchAll(/^ {4}([A-Za-z0-9_-]+):\s*$/gm)].map((match) => match[1]),
);
const refs = [...spec.matchAll(/#\/components\/schemas\/([A-Za-z0-9_-]+)/g)].map((match) => match[1]);
const missing = [...new Set(refs.filter((name) => !definedSchemas.has(name)))];
if (missing.length > 0) {
  fail(`не найдены схемы для $ref: ${missing.join(', ')}`);
}

await mkdir(dist, { recursive: true });
await copyFile(specPath, path.join(dist, 'openapi.yaml'));
await copyFile(uiPath, path.join(dist, 'api.html'));

const digest = createHash('sha256').update(spec).digest('hex');
const manifest = {
  generatedAt: new Date().toISOString(),
  source: 'docs/lab4/openapi.yaml',
  openapi: '3.0.3',
  sha256: digest,
  paths: pathMatches.length,
  operations: operationMatches.length,
  schemas: definedSchemas.size,
  artifacts: ['openapi.yaml', 'api.html', 'swagger-build.json'],
};

await writeFile(path.join(dist, 'swagger-build.json'), `${JSON.stringify(manifest, null, 2)}\n`);

console.log(
  `Swagger build: ${manifest.paths} paths, ${manifest.operations} operations, ` +
    `${manifest.schemas} schemas, sha256 ${digest.slice(0, 12)}…`,
);
