#!/usr/bin/env node
/**
 * Проверка YAML-конфигураций инфраструктуры без запуска Docker.
 * Проверяет синтаксис и обязательные ключи compose, Render и GitHub Actions.
 */

import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function fail(message) {
  console.error(`Config validation failed: ${message}`);
  process.exit(1);
}

async function parseYaml(relativePath) {
  const file = path.join(root, relativePath);
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    fail(`не найден ${relativePath}`);
  }
  try {
    return YAML.parse(text);
  } catch (error) {
    fail(`${relativePath}: ${error.message}`);
  }
}

async function requireFile(relativePath) {
  try {
    const info = await stat(path.join(root, relativePath));
    if (!info.isFile() || info.size === 0) fail(`${relativePath} пуст`);
  } catch {
    fail(`не найден ${relativePath}`);
  }
}

const compose = await parseYaml('docker-compose.yml');
for (const service of ['db', 'server', 'web']) {
  if (!compose?.services?.[service]) fail(`docker-compose.yml: нет сервиса ${service}`);
}
if (!compose.services.server.healthcheck) fail('docker-compose.yml: у server нет healthcheck');
if (!compose.services.server.depends_on?.db) fail('docker-compose.yml: server не зависит от db');

const sonar = await parseYaml('infra/sonarqube/docker-compose.yml');
if (!sonar?.services?.sonarqube) fail('SonarQube compose: нет сервиса sonarqube');
if (!sonar.services.sonarqube.ports?.some((port) => String(port).startsWith('9000:'))) {
  fail('SonarQube compose: порт 9000 не опубликован');
}

const render = await parseYaml('render.yaml');
if (!Array.isArray(render?.services) || render.services.length < 2) {
  fail('render.yaml: ожидаются сервисы backend и web');
}
if (!render.services.some((service) => service.healthCheckPath === '/health')) {
  fail('render.yaml: у backend нет healthCheckPath=/health');
}

const ci = await parseYaml('.github/workflows/ci.yml');
for (const job of ['contract', 'infrastructure', 'docker', 'sonarqube', 'deploy']) {
  if (!ci?.jobs?.[job]) fail(`CI: нет job ${job}`);
}
if (!ci.jobs.contract.steps?.some((step) => step.run === 'npm run build:docs')) {
  fail('CI: contract не генерирует Swagger');
}
if (!ci.jobs.docker.steps?.some((step) => step.run === 'docker compose config --quiet')) {
  fail('CI: docker не проверяет compose');
}

const spec = await parseYaml('docs/lab4/openapi.yaml');
if (spec?.openapi !== '3.0.3') fail('OpenAPI: ожидается версия 3.0.3');
if (!spec?.paths || Object.keys(spec.paths).length === 0) fail('OpenAPI: нет paths');

for (const file of [
  'infra/server/Dockerfile',
  'infra/web/Dockerfile',
  'infra/web/nginx.conf',
  'infra/server/src/server.mjs',
  'infra/server/test/server.test.mjs',
  'docs/lab4/schema.sql',
  'sonar-project.properties',
]) {
  await requireFile(file);
}

const pathCount = Object.keys(spec.paths).length;
const operationCount = Object.values(spec.paths).reduce(
  (sum, item) => sum + ['get', 'post', 'put', 'patch', 'delete'].filter((method) => item[method]).length,
  0,
);
console.log(
  `Config validation: compose ${Object.keys(compose.services).length} services, ` +
    `Render ${render.services.length} services, CI ${Object.keys(ci.jobs).length} jobs, ` +
    `OpenAPI ${pathCount} paths / ${operationCount} operations`,
);
