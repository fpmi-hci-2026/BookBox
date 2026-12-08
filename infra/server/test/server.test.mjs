import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../src/server.mjs';

let server;
let base;

before(async () => {
  server = createApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  base = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET / возвращает описание сервиса', async () => {
  const response = await fetch(`${base}/`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.service, 'BookBox-Server');
  assert.ok(body.endpoints.includes('/health'));
});

test('GET /health возвращает статус ok', async () => {
  const response = await fetch(`${base}/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'ok');
  assert.ok(body.uptimeSeconds >= 0);
});

test('GET /api/v1/books возвращает демонстрационный каталог', async () => {
  const response = await fetch(`${base}/api/v1/books`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.total, 2);
  assert.equal(body.items[0].currency, 'BYN');
});

test('GET /api/v1/books/{id} возвращает книгу', async () => {
  const response = await fetch(`${base}/api/v1/books/3f2b6c1e-8a4d-4c7e-9b1a-2d5e8f7a6c01`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.title, 'Мастер и Маргарита');
});

test('неизвестный маршрут возвращает problem+json', async () => {
  const response = await fetch(`${base}/missing`);
  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type'), /application\/json/);
  const body = await response.json();
  assert.equal(body.status, 404);
});

test('POST отклоняется с кодом 405', async () => {
  const response = await fetch(`${base}/health`, { method: 'POST' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});
