import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import SwaggerParser from '@apidevtools/swagger-parser';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const spec = await SwaggerParser.validate(fileURLToPath(new URL('../../docs/lab9/openapi.yaml', import.meta.url)),
  { resolve: { external: false } });
const ajv = addFormats(new Ajv({ strict: false, allErrors: true, multipleOfPrecision: 8 }));
ajv.addFormat('password', true);
const operations = Object.values(spec.paths).flatMap((path) => Object.values(path).filter((entry) => entry?.operationId));
assert.equal(operations.length, 20);
function schemaCheck(schema, data) {
  const validate = ajv.compile(schema);
  assert.ok(validate(data), ajv.errorsText(validate.errors));
}
for (const operation of operations) {
  const media = operation.requestBody?.content?.['application/json'];
  if (media?.example) schemaCheck(media.schema, media.example);
}
console.log('Lab 9 OpenAPI: 20 operations, schemas and request examples valid.');
if (process.argv.includes('--spec-only')) process.exit(0);

const { startTestServer } = await import('../../BookBox-Server/test-support/start-test-server.js');
const fixture = await startTestServer(process.env.TEST_DATABASE_URL);
let client;
const checks = [];
async function send(path, method, status, token, body) {
  const response = await fetch(`${fixture.baseUrl}/v1${path}`, { method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  assert.equal(response.status, status, `${method} ${path}`);
  const template = path.split('?')[0].replace(/\/books\/[a-f0-9-]{36}$/, '/books/{bookId}');
  const operation = spec.paths[template]?.[method.toLowerCase()];
  const contract = operation?.responses[status];
  assert.ok(contract, `${method} ${template}: undocumented ${status}`);
  const data = status === 204 ? undefined : await response.json();
  if (data) schemaCheck(contract.content[response.headers.get('content-type').split(';')[0]].schema, data);
  else assert.equal(await response.text(), '');
  if (status === 201 && path === '/admin/books') assert.equal(response.headers.get('location'), `${fixture.baseUrl}/v1/admin/books/${data.id}`);
  checks.push(`${method} ${template} ${status}`);
  return data;
}
try {
  const admin = await send('/auth/register', 'POST', 201, null,
    { email: 'contract-admin@example.test', password: 'contract-test-password', displayName: 'Администратор' });
  const token = admin.accessToken;
  await send('/admin/books', 'GET', 401);
  await send('/admin/books', 'GET', 403, token);
  await fixture.pool.query("INSERT INTO account_roles (account_id, role_code) VALUES ($1,'admin')", [admin.account.id]);
  const input = { title: 'Проверка синхронизации ЛР 9', authors: ['Проверочный автор'], price: 19.9, stock: 3,
    publisherId: '10000000-0000-4000-8000-000000000001', genreIds: [] };
  const book = await send('/admin/books', 'POST', 201, token, input);
  await send(`/admin/books/${book.id}`, 'GET', 200, token);
  assert.equal((await send('/admin/books?q=синхронизации&pageSize=1', 'GET', 200, token)).total, 1);
  await send('/admin/books?page=0', 'GET', 400, token);
  await send('/admin/books', 'POST', 422, token, { ...input, stock: -1 });
  const updated = await send(`/admin/books/${book.id}`, 'PUT', 200, token, { ...input, stock: 2, price: 23.45 });
  assert.equal(updated.price, 23.45);
  const { rows: [{ schema }] } = await fixture.pool.query('SELECT current_schema() AS schema');
  const url = new URL(process.env.TEST_DATABASE_URL);
  url.searchParams.set('options', `-c search_path=${schema} -c timezone=UTC`);
  client = new Client({ name: 'bookbox-lab9-check', version: '1.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath,
    args: [fileURLToPath(new URL('../lab8/mcp/server.mjs', import.meta.url))],
    env: { ...process.env, DATABASE_URL: url.href }, stderr: 'pipe' }));
  const search = await client.callTool({ name: 'search_books', arguments: { query: input.title } });
  assert.equal(search.structuredContent.items[0].id, book.id);
  assert.equal(search.structuredContent.items[0].price, 23.45);
  const inventory = await client.callTool({ name: 'check_inventory', arguments: { bookId: book.id } });
  assert.equal(inventory.structuredContent.book.stock, 2);
  let invalidRejected = false;
  try { invalidRejected = (await client.callTool({ name: 'check_inventory', arguments: { bookId: 'invalid' } })).isError === true; }
  catch { invalidRejected = true; }
  assert.ok(invalidRejected, 'MCP must reject an invalid UUID');
  await send(`/admin/books/${book.id}`, 'DELETE', 204, token);
  await send(`/admin/books/${book.id}`, 'DELETE', 204, token);
  await send(`/admin/books/${book.id}`, 'GET', 404, token);
  assert.equal((await client.callTool({ name: 'search_books', arguments: { query: input.title } })).structuredContent.items.length, 0);
  assert.equal((await client.callTool({ name: 'check_inventory', arguments: { bookId: book.id } })).structuredContent.found, false);
  const resource = await client.readResource({ uri: 'bookbox://catalog/books' });
  assert.ok(!JSON.parse(resource.contents[0].text).some((item) => item.id === book.id));
  const prompt = await client.getPrompt({ name: 'find_available_book', arguments: { query: input.title } });
  assert.ok(prompt.messages.length);
  console.log(`Lab 9 live contract: ${checks.length} expected responses; MCP search, inventory, invalid UUID, archive, resource and prompt verified.`);
} finally {
  await client?.close();
  await fixture.stop();
}
