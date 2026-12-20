import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import SwaggerParser from '@apidevtools/swagger-parser';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const specPath = fileURLToPath(new URL('../../docs/lab9/compatibility-openapi.yaml', import.meta.url));
const spec = await SwaggerParser.validate(specPath, { resolve: { external: false } });
const ajv = addFormats(new Ajv({ allErrors: true, strict: false }));
ajv.addFormat('password', true);

const operations = new Map();
for (const [path, methods] of Object.entries(spec.paths)) {
  for (const [method, operation] of Object.entries(methods)) {
    if (!operation.operationId) continue;
    assert.ok(!operations.has(operation.operationId), `Duplicate operationId ${operation.operationId}`);
    const parameters = [...(methods.parameters ?? []), ...(operation.parameters ?? [])];
    operations.set(operation.operationId, { ...operation, method: method.toUpperCase(), path, parameters });
  }
}
assert.equal(operations.size, 15, 'Expected 15 documented operations');

function assertSchema(schema, value, label) {
  const validate = ajv.compile(schema);
  assert.ok(validate(value), `${label}: ${ajv.errorsText(validate.errors, { separator: '; ' })}`);
}

function assertExamples(media, label) {
  if ('example' in media) assertSchema(media.schema, media.example, label);
  for (const [name, example] of Object.entries(media.examples ?? {})) {
    assertSchema(media.schema, example.value, `${label} (${name})`);
  }
}

for (const [id, operation] of operations) {
  for (const parameter of operation.parameters) assertExamples(parameter, `${id} ${parameter.name}`);
  for (const media of Object.values(operation.requestBody?.content ?? {})) assertExamples(media, `${id} request example`);
  for (const [status, response] of Object.entries(operation.responses)) {
    for (const media of Object.values(response.content ?? {})) assertExamples(media, `${id} ${status} example`);
    for (const [header, value] of Object.entries(response.headers ?? {})) assertExamples(value, `${id} ${header} example`);
  }
}
console.log(`OpenAPI ${spec.openapi} and its examples validated (${operations.size} operations).`);

function parameterValue(value, { type }) {
  if (type === 'number' || type === 'integer') return Number(value);
  if (type === 'boolean' && (value === 'true' || value === 'false')) return value === 'true';
  return value;
}

async function checkLive() {
  const { startTestServer } = await import('../../BookBox-Server/test-support/start-test-server.js');
  const fixture = await startTestServer(process.env.TEST_DATABASE_URL);
  const exercised = new Set();
  let successful = 0;
  let failed = 0;

  async function send(id, status, { args = {}, query = {}, token, data, rawBody, mediaType, pathOverride } = {}) {
    const operation = operations.get(id);
    assert.ok(operation, `Unknown operation ${id}`);
    const path = pathOverride ?? operation.path.replace(/\{([^}]+)\}/g, (_match, field) => {
      assert.ok(Object.hasOwn(args, field), `Missing path parameter ${field}`);
      return encodeURIComponent(args[field]);
    });
    const label = `${operation.method} ${path} (${status})`;
    const search = new URLSearchParams(query);
    if (status < 300) {
      for (const parameter of operation.parameters) {
        const values = parameter.in === 'path' ? args : query;
        const value = values[parameter.name];
        if (value !== undefined || parameter.required) {
          assertSchema(parameter.schema, parameterValue(value, parameter.schema), `${label} ${parameter.name}`);
        }
      }
      if (operation.requestBody) {
        assertSchema(operation.requestBody.content['application/json'].schema, data, `${label} request`);
      }
      if ((operation.security ?? spec.security).length) assert.ok(token, `${label} requires a token`);
    }
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (data !== undefined || rawBody !== undefined) headers['Content-Type'] = mediaType ?? 'application/json';
    const url = new URL(`/v1${path}`, fixture.baseUrl);
    url.search = search.toString();
    const response = await fetch(url, {
      method: operation.method, headers, body: rawBody ?? JSON.stringify(data), signal: AbortSignal.timeout(8000),
    });
    assert.equal(response.status, status, label);
    const contract = operation.responses[response.status];
    assert.ok(contract, `${label} is missing from OpenAPI`);
    for (const [header, { schema }] of Object.entries(contract.headers ?? {})) {
      const value = response.headers.get(header);
      assert.notEqual(value, null, `${label} must return ${header}`);
      assertSchema(schema, parameterValue(value, schema), `${label} ${header}`);
    }
    let body;
    if (contract.content) {
      const contentType = response.headers.get('content-type')?.split(';')[0];
      assert.ok(contract.content[contentType], `${label} returned undocumented Content-Type ${contentType}`);
      body = await response.json();
      assertSchema(contract.content[contentType].schema, body, `${label} response`);
      if (status >= 400) assert.equal(body.status, status, label);
    } else {
      assert.equal(await response.text(), '', `${label} should have no response body`);
    }
    if (status < 300) {
      exercised.add(id);
      successful += 1;
    } else {
      failed += 1;
    }
    return { body, headers: response.headers };
  }

  const password = 'bookbox-demo-42';
  const email = 'demo@example.test';
  const bookId = '40000000-0000-4000-8000-000000000001';
  const missingBook = '40000000-0000-4000-8000-000000000099';
  const outOfStock = '40000000-0000-4000-8000-000000000002';
  const orderData = {
    delivery: { method: 'courier', city: 'Минск', street: 'Книжная', house: '12', recipientName: 'Анна' },
    giftWrap: true,
  };
  try {
    const catalog = await send('listBooks', 200, { query: { maxPrice: '3e1', pageSize: '2', sort: 'price_asc' } });
    assert.deepEqual(catalog.body.items.map((book) => book.price), [21.5, 24.9]);
    assert.equal(catalog.headers.get('X-Total-Count'), '3');
    assert.equal(catalog.body.total, 3);
    await send('getBook', 200, { args: { bookId } });
    await send('listGenres', 200);
    await send('listPublishers', 200);
    await send('listBooks', 400, { query: { maxPrice: 'invalid' } });
    await send('getBook', 404, { args: { bookId: missingBook } });
    await send('getBook', 400, { pathOverride: '/books/%E0%A4%A' });

    const registered = await send('register', 201, { data: { email, password, displayName: 'Анна' } });
    assert.equal(registered.headers.get('location'), `${fixture.baseUrl}/v1/me`);
    await send('register', 409, { data: { email, password, displayName: 'Анна' } });
    await send('register', 400, { rawBody: '{' });
    await send('login', 415, { rawBody: '{}', mediaType: 'text/plain' });
    await send('login', 415, { rawBody: '{}', mediaType: 'application/json; charset=iso-8859-1' });
    await send('login', 413, { data: { email, password: 'a'.repeat(17000) } });
    await send('login', 401, { data: { email, password: 'invalid-password' } });
    const { body: { accessToken: token } } = await send('login', 200, { data: { email, password } });
    await send('getMe', 401);
    await send('getMe', 200, { token });
    await send('updateMe', 400, { token, data: {} });
    await send('updateMe', 200, { token, data: { displayName: 'Анна П.', phone: null } });

    await send('getCart', 200, { token });
    await send('createOrder', 422, { token, data: { delivery: orderData.delivery } });
    assert.equal((await send('createOrder', 409, { token, data: orderData })).body.code, 'empty_cart');
    await send('upsertCartItem', 422, { token, args: { bookId }, data: { quantity: 0 } });
    // D1: количество больше остатка отклоняется уже на добавлении в корзину.
    await send('upsertCartItem', 409, { token, args: { bookId: outOfStock }, data: { quantity: 1 } });
    const deadSouls = '40000000-0000-4000-8000-000000000005';
    await send('upsertCartItem', 200, { token, args: { bookId: deadSouls }, data: { quantity: 1 } });
    // Имитируем покупку последнего экземпляра другим покупателем перед оформлением.
    await fixture.pool.query('UPDATE books SET stock = 0 WHERE id = $1', [deadSouls]);
    const shortage = await send('createOrder', 409, { token, data: orderData });
    assert.equal(shortage.body.unavailableItems[0].bookId, deadSouls);
    await fixture.pool.query('UPDATE books SET stock = 1 WHERE id = $1', [deadSouls]);
    await send('removeCartItem', 204, { token, args: { bookId: deadSouls } });
    // D3: повторное удаление идемпотентно.
    await send('removeCartItem', 204, { token, args: { bookId: deadSouls } });
    await send('clearCart', 204, { token });
    await send('upsertCartItem', 200, { token, args: { bookId }, data: { quantity: 1 } });

    const order = await send('createOrder', 201, { token, data: orderData });
    const { id: orderId } = order.body;
    assert.equal(order.headers.get('location'), `${fixture.baseUrl}/v1/me/orders/${orderId}`);
    assert.equal(order.body.total, 32.9);
    await send('listMyOrders', 200, { token, query: { status: 'pending_payment', pageSize: '1' } });
    await send('getMyOrder', 200, { token, args: { orderId } });
    const { body: stranger } = await send('register', 201, {
      data: { email: 'other@example.test', password, displayName: 'Ирина' },
    });
    await send('getMyOrder', 404, { token: stranger.accessToken, args: { orderId } });
    await fixture.pool.query('DELETE FROM account_roles WHERE account_id = $1', [stranger.account.id]);
    await send('getCart', 403, { token: stranger.accessToken });

    assert.deepEqual([...exercised].sort(), [...operations.keys()].sort(), 'Successful response tested for every operation');
    console.log(`Live PostgreSQL API: ${exercised.size}/${operations.size} operations, ${successful} successful responses and ${failed} expected errors.`);
  } finally {
    await fixture.stop();
  }
}

if (!process.argv.includes('--spec-only')) await checkLive();
