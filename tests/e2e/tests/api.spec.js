import { test, expect } from '../support/fixtures.js';
import { validateSchema } from '../support/schemas.js';
import { bookIds, bookTitles, catalogSize, delivery } from '../fixtures/test-data.js';
import { uniqueEmail } from '../support/api-client.js';

function expectSchema(name, body) {
  const { valid, errors } = validateSchema(name, body);
  expect(valid, `${name}: ${JSON.stringify(errors)}`).toBe(true);
}

function expectProblem(result, status, code) {
  expect(result.status).toBe(status);
  expect(result.headers['content-type']).toContain('application/problem+json');
  expectSchema('problem', result.body);
  expect(result.body.status).toBe(status);
  if (code) expect(result.body.code).toBe(code);
}

async function createOrderFor(api, token, bookId, options = {}) {
  const added = await api.setCartItem(token, bookId, options.quantity || 1);
  expect(added.status).toBe(200);
  return api.createOrder(token, options.order || {});
}

test.describe('@api Контрактные и интеграционные API-тесты', () => {
  test('GET /books возвращает 20 книг по JSON-схеме и X-Total-Count', async ({ api }) => {
    const result = await api.books();
    expect(result.status).toBe(200);
    expect(result.headers['content-type']).toContain('application/json');
    expect(result.headers['x-total-count']).toBe(String(catalogSize));
    expectSchema('booksPage', result.body);
    expect(result.body.total).toBe(catalogSize);
    expect(result.body.page).toBe(1);
    expect(result.body.pageSize).toBe(20);
    expect(result.body.items).toHaveLength(catalogSize);
  });

  test('фильтр maxPrice=30 и сортировка price_asc дают 3 книги по возрастанию цены', async ({ api }) => {
    const result = await api.books({ maxPrice: 30, sort: 'price_asc' });
    expect(result.status).toBe(200);
    expectSchema('booksPage', result.body);
    expect(result.body.total).toBe(3);
    expect(result.body.items.map(({ price }) => price)).toEqual([21.5, 24.9, 30]);
    expect(result.body.items.map(({ title }) => title)).toEqual([bookTitles.nineteen, bookTitles.master, bookTitles.deadSouls]);
  });

  test('пагинация pageSize=5&page=2 возвращает вторую страницу без пересечений', async ({ api }) => {
    const first = await api.books({ pageSize: 5, page: 1 });
    const second = await api.books({ pageSize: 5, page: 2 });
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expectSchema('booksPage', first.body);
    expectSchema('booksPage', second.body);
    expect(second.body.page).toBe(2);
    expect(second.body.pageSize).toBe(5);
    expect(second.body.items).toHaveLength(5);
    expect(second.body.total).toBe(catalogSize);
    const firstIds = new Set(first.body.items.map(({ id }) => id));
    expect(second.body.items.some(({ id }) => firstIds.has(id))).toBe(false);
  });

  test('некорректные параметры каталога дают 400 с указанием поля', async ({ api }) => {
    const cases = [
      [{ pageSize: 101 }, 'pageSize'],
      [{ page: 0 }, 'page'],
      [{ minPrice: 'abc' }, 'minPrice'],
      [{ maxPrice: '1e309' }, 'maxPrice'],
      [{ minPrice: 30, maxPrice: 10 }, 'maxPrice'],
      [{ genreId: 'not-a-uuid' }, 'genreId'],
      [{ sort: 'unknown' }, 'sort'],
      [{ inStock: 'TRUE' }, 'inStock'],
    ];
    for (const [params, field] of cases) {
      const result = await api.books(params);
      expectProblem(result, 400, 'bad_request');
      expect(result.body.errors.some((error) => error.field === field), `${JSON.stringify(params)} → ${field}`).toBe(true);
    }
  });

  test('детальная книга соответствует схеме, неизвестный и некорректный id дают 404', async ({ api }) => {
    const detail = await api.book(bookIds.master);
    expect(detail.status).toBe(200);
    expectSchema('bookDetail', detail.body);
    expect(detail.body.description).toContain('Воланде');
    expect(detail.body.authors[0].name).toBe('Михаил Булгаков');
    expect(detail.body.genres).toHaveLength(2);
    expectProblem(await api.book('40000000-0000-4000-8000-000000000099'), 404, 'not_found');
    expectProblem(await api.book('not-a-uuid'), 404, 'not_found');
  });

  test('справочники жанров и издательств доступны без авторизации', async ({ api }) => {
    const genres = await api.genres();
    expect(genres.status).toBe(200);
    expect(genres.body.total).toBe(5);
    expect(genres.body.items.map(({ name }) => name)).toContain('Тестовая проза');
    const publishers = await api.send('GET', '/publishers');
    expect(publishers.status).toBe(200);
    expect(publishers.body.total).toBe(2);
    expect(publishers.body.items.map(({ name }) => name)).toEqual(['АСТ', 'Эксмо']);
  });

  test('регистрация возвращает 201, Location, сессию и нормализованный email', async ({ api }) => {
    const email = uniqueEmail('Upper');
    const result = await api.register({ email: email.toUpperCase(), displayName: '  Анна  ' });
    expect(result.status).toBe(201);
    expect(result.headers['content-type']).toContain('application/json');
    expect(result.headers.location).toMatch(/\/v1\/me$/);
    expectSchema('session', result.body);
    expect(result.body.account.email).toBe(email.toLowerCase());
    expect(result.body.account.displayName).toBe('Анна');
    expect(result.body.account.roles).toEqual(['buyer']);
    expect(result.body.account).not.toHaveProperty('passwordHash');
  });

  test('повторная регистрация email возвращает 409 email_taken', async ({ api }) => {
    const email = uniqueEmail('dup');
    expect((await api.register({ email })).status).toBe(201);
    const duplicate = await api.register({ email });
    expectProblem(duplicate, 409, 'email_taken');
  });

  test('невалидное тело регистрации возвращает 422 со списком полей', async ({ api }) => {
    const result = await api.send('POST', '/auth/register', {
      data: { email: 'bad-email', password: 'short', displayName: '' },
    });
    expectProblem(result, 422, 'validation_failed');
    const fields = result.body.errors.map(({ field }) => field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'password', 'displayName']));
  });

  test('битый JSON даёт 400, а не-JSON Content-Type — 415', async ({ api }) => {
    const malformed = await api.send('POST', '/auth/register', {
      rawBody: '{"email":',
      headers: { 'Content-Type': 'application/json' },
    });
    expectProblem(malformed, 400, 'bad_request');
    const unsupported = await api.send('POST', '/auth/register', {
      rawBody: 'email=test@example.test',
      headers: { 'Content-Type': 'text/plain' },
    });
    expectProblem(unsupported, 415, 'unsupported_media_type');
  });

  test('вход с верным паролем возвращает сессию, а неверный и неизвестный — одинаковый 401', async ({ api }) => {
    const user = await api.registerBuyer();
    const valid = await api.login(user.email.toUpperCase(), user.password);
    expect(valid.status).toBe(200);
    expectSchema('session', valid.body);
    expect(valid.body.account.id).toBe(user.account.id);

    const wrong = await api.login(user.email, 'НеверныйПароль1');
    const unknown = await api.login(uniqueEmail('absent'), 'НеверныйПароль1');
    expectProblem(wrong, 401, 'unauthorized');
    expectProblem(unknown, 401, 'unauthorized');
    expect(wrong.headers['www-authenticate']).toBe('Bearer');
    expect(wrong.body).toEqual(unknown.body);
  });

  test('защищённые эндпоинты требуют Bearer-токен и принимают регистр схемы', async ({ api }) => {
    const user = await api.registerBuyer();
    expectProblem(await api.send('GET', '/me'), 401, 'unauthorized');
    expectProblem(await api.send('GET', '/me', { token: 'not-a-jwt' }), 401, 'unauthorized');
    const valid = await api.me(user.accessToken);
    expect(valid.status).toBe(200);
    expectSchema('account', valid.body);
    const lowercaseScheme = await api.send('GET', '/me', {
      headers: { Authorization: `bearer ${user.accessToken}` },
    });
    expect(lowercaseScheme.status).toBe(200);
  });

  test('профиль обновляется через PATCH /me, пустое тело и пустое имя отклоняются', async ({ api }) => {
    const user = await api.registerBuyer();
    const updated = await api.send('PATCH', '/me', {
      token: user.accessToken,
      data: { displayName: '  Новое Имя  ', phone: '+375 29 111-22-33' },
    });
    expect(updated.status).toBe(200);
    expectSchema('account', updated.body);
    expect(updated.body.displayName).toBe('Новое Имя');
    expect(updated.body.phone).toBe('+375 29 111-22-33');
    const cleared = await api.send('PATCH', '/me', { token: user.accessToken, data: { phone: null } });
    expect(cleared.status).toBe(200);
    expect(cleared.body.phone).toBeNull();
    expectProblem(await api.send('PATCH', '/me', { token: user.accessToken, data: {} }), 400, 'bad_request');
    expectProblem(await api.send('PATCH', '/me', { token: user.accessToken, data: { displayName: '   ' } }), 422, 'validation_failed');
  });

  test('роль без buyer получает 403 на корзину и заказы', async ({ api, db }) => {
    const user = await api.registerBuyer();
    await db.query("DELETE FROM account_roles WHERE account_id = $1 AND role_code = 'buyer'", [user.account.id]);
    const cart = await api.cart(user.accessToken);
    expectProblem(cart, 403, 'forbidden');
    const orders = await api.orders(user.accessToken);
    expectProblem(orders, 403, 'forbidden');
  });

  test('корзина: чтение, идемпотентный PUT, валидация количества и удаление всей корзины', async ({ api }) => {
    const user = await api.registerBuyer();
    const empty = await api.cart(user.accessToken);
    expect(empty.status).toBe(200);
    expectSchema('cart', empty.body);
    expect(empty.body.items).toEqual([]);
    expect(empty.body.totalQuantity).toBe(0);

    const first = await api.setCartItem(user.accessToken, bookIds.master, 2);
    const repeated = await api.setCartItem(user.accessToken, bookIds.master, 2);
    expect(first.status).toBe(200);
    expectSchema('cart', first.body);
    expect(first.body.totalQuantity).toBe(2);
    expect(first.body.subtotal).toBe(49.8);
    expect(repeated.body).toEqual(first.body);

    expectProblem(await api.setCartItem(user.accessToken, bookIds.master, 0), 422, 'validation_failed');
    expectProblem(await api.setCartItem(user.accessToken, bookIds.master, 100), 422, 'validation_failed');
    expectProblem(await api.setCartItem(user.accessToken, '40000000-0000-4000-8000-000000000099', 1), 404, 'not_found');
    expectProblem(await api.setCartItem(user.accessToken, 'not-a-uuid', 1), 404, 'not_found');

    expect((await api.removeCartItem(user.accessToken, bookIds.master)).status).toBe(204);
    expect((await api.clearCart(user.accessToken)).status).toBe(204);
    expect((await api.cart(user.accessToken)).body.items).toEqual([]);
  });

  test('корзина не принимает количество больше остатка (дефект D1)', async ({ api }) => {
    const user = await api.registerBuyer();
    const result = await api.setCartItem(user.accessToken, bookIds.deadSouls, 2);
    expectProblem(result, 409, 'insufficient_stock');
    expect(result.body.unavailableItems).toEqual([
      { bookId: bookIds.deadSouls, title: bookTitles.deadSouls, requested: 2, available: 1 },
    ]);
    expect((await api.cart(user.accessToken)).body.items).toEqual([]);
  });

  test('повторный DELETE позиции корзины идемпотентен (дефект D3)', async ({ api }) => {
    const user = await api.registerBuyer();
    expect((await api.setCartItem(user.accessToken, bookIds.master, 1)).status).toBe(200);
    expect((await api.removeCartItem(user.accessToken, bookIds.master)).status).toBe(204);
    const repeated = await api.removeCartItem(user.accessToken, bookIds.master);
    expect(repeated.status).toBe(204);
    expect((await api.cart(user.accessToken)).body.items).toEqual([]);
  });

  test('оформление заказа из пустой корзины возвращает 409 empty_cart', async ({ api }) => {
    const user = await api.registerBuyer();
    const result = await api.createOrder(user.accessToken);
    expectProblem(result, 409, 'empty_cart');
  });

  test('заказ создаётся по схеме, резервирует остаток, очищает корзину и доступен в истории', async ({ api }) => {
    const user = await api.registerBuyer();
    const before = await api.book(bookIds.test13);
    expect(before.status).toBe(200);
    const added = await api.setCartItem(user.accessToken, bookIds.test13, 2);
    expect(added.status).toBe(200);
    const created = await api.createOrder(user.accessToken, {
      delivery: { method: 'courier', city: 'Минск', apartment: '7' },
      giftWrap: true,
    });
    expect(created.status).toBe(201);
    expectSchema('order', created.body);
    expect(created.headers.location).toBe(`http://127.0.0.1:3001/v1/me/orders/${created.body.id}`);
    expect(created.body.total).toBe(84);
    expect(created.body.status).toBe('pending_payment');
    expect(created.body.giftWrap).toBe(true);
    expect(created.body.delivery.apartment).toBe('7');
    expect(created.body.items).toEqual([{
      bookId: bookIds.test13,
      title: bookTitles.test13,
      quantity: 2,
      unitPrice: 38,
      lineTotal: 76,
    }]);

    const detail = await api.order(user.accessToken, created.body.id);
    expect(detail.status).toBe(200);
    expect(detail.body).toEqual(created.body);
    const after = await api.book(bookIds.test13);
    expect(after.body.stock).toBe(before.body.stock - 2);
    expect((await api.cart(user.accessToken)).body.items).toEqual([]);
    const list = await api.orders(user.accessToken);
    expect(list.status).toBe(200);
    expectSchema('ordersPage', list.body);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].id).toBe(created.body.id);
  });

  test('невалидные данные заказа возвращают 422, чужие заказы — 404', async ({ api }) => {
    const owner = await api.registerBuyer();
    const other = await api.registerBuyer();
    expectProblem(await api.send('POST', '/me/orders', {
      token: owner.accessToken,
      data: { delivery: { method: 'courier' }, giftWrap: false },
    }), 422, 'validation_failed');
    await api.setCartItem(owner.accessToken, bookIds.test16, 1);
    expectProblem(await api.send('POST', '/me/orders', {
      token: owner.accessToken,
      data: { delivery: { ...delivery, method: 'drone' }, giftWrap: 'yes' },
    }), 422, 'validation_failed');
    const created = await api.createOrder(owner.accessToken);
    expect(created.status).toBe(201);
    expectProblem(await api.order(other.accessToken, created.body.id), 404, 'not_found');
    expect((await api.orders(other.accessToken)).body.total).toBe(0);
  });

  test('история заказов поддерживает страницы и фильтр статуса, некорректный запрос — 400', async ({ api }) => {
    const user = await api.registerBuyer();
    const first = await createOrderFor(api, user.accessToken, bookIds.test14);
    const second = await createOrderFor(api, user.accessToken, bookIds.test15);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);

    const page1 = await api.orders(user.accessToken, '?pageSize=1&page=1');
    const page2 = await api.orders(user.accessToken, '?pageSize=1&page=2');
    expect(page1.status).toBe(200);
    expectSchema('ordersPage', page1.body);
    expect(page1.body.total).toBe(2);
    expect(page1.body.items).toHaveLength(1);
    expect(page2.body.items).toHaveLength(1);
    expect(page1.body.items[0].id).not.toBe(page2.body.items[0].id);
    const paid = await api.orders(user.accessToken, '?status=paid');
    expect(paid.body.total).toBe(0);
    const pending = await api.orders(user.accessToken, '?status=pending_payment');
    expect(pending.body.total).toBe(2);
    expectProblem(await api.orders(user.accessToken, '?status=unknown'), 400, 'bad_request');
    expectProblem(await api.orders(user.accessToken, '?page=0'), 400, 'bad_request');
    expectProblem(await api.orders(user.accessToken, '?pageSize=101'), 400, 'bad_request');
  });

  test('корзины разных покупателей изолированы через API', async ({ api }) => {
    const first = await api.registerBuyer();
    const second = await api.registerBuyer();
    await api.setCartItem(first.accessToken, bookIds.pride, 3);
    expect((await api.cart(first.accessToken)).body.totalQuantity).toBe(3);
    const other = await api.cart(second.accessToken);
    expect(other.status).toBe(200);
    expect(other.body.items).toEqual([]);
  });
});

async function registerAdmin(api, db) {
  const user = await api.registerBuyer({ prefix: 'admin' });
  await db.query("INSERT INTO account_roles (account_id, role_code) VALUES ($1, 'admin')", [user.account.id]);
  const login = await api.login(user.email, user.password);
  expect(login.status).toBe(200);
  expect(login.body.account.roles).toEqual(['admin', 'buyer']);
  return login.body;
}

function adminBookInput(title, overrides = {}) {
  return {
    title,
    authors: ['E2E Автор'],
    publisherId: '10000000-0000-4000-8000-000000000001',
    genreIds: [],
    price: 19.9,
    stock: 7,
    isbn: null,
    publicationYear: 2026,
    description: 'Книга, созданная E2E-тестом.',
    preorderEnabled: false,
    ...overrides,
  };
}

test.describe('@api @admin Административный каталог и архивирование', () => {
  test('админ-эндпоинты требуют токен и отклоняют покупателя (401/403)', async ({ api, db }) => {
    const admin = await registerAdmin(api, db);
    const buyer = await api.registerBuyer();
    const id = bookIds.master;
    const operations = [
      ['GET', '/admin/books'],
      ['POST', '/admin/books', adminBookInput('E2E Запрет')],
      ['GET', `/admin/books/${id}`],
      ['PUT', `/admin/books/${id}`, adminBookInput('E2E Запрет')],
      ['DELETE', `/admin/books/${id}`],
    ];
    for (const [method, path, data] of operations) {
      expectProblem(await api.send(method, path, { token: buyer.accessToken, data }), 403, 'forbidden');
      expectProblem(await api.send(method, path, { data }), 401, 'unauthorized');
      expectProblem(await api.send(method, path, { token: 'not-a-jwt', data }), 401, 'unauthorized');
    }
    const stillThere = await api.book(id);
    expect(stillThere.status).toBe(200);
    expect((await api.adminBooks(admin.accessToken)).status).toBe(200);
  });

  test('администратор создаёт книгу, а валидация отклоняет неверные поля (201/409/422)', async ({ api, db }) => {
    const admin = await registerAdmin(api, db);
    const title = `E2E Книга ${Date.now()}`;
    const data = adminBookInput(title, {
      isbn: `e2e-${Date.now()}`,
      genreIds: ['30000000-0000-4000-8000-000000000002'],
    });
    const created = await api.createBook(admin.accessToken, data);
    expect(created.status).toBe(201);
    expect(created.headers.location).toMatch(new RegExp(`/v1/admin/books/${created.body.id}$`));
    expectSchema('bookDetail', created.body);
    expect(created.body).toMatchObject({
      title, price: 19.9, stock: 7, isbn: data.isbn, archived: false, preorderEnabled: false,
    });
    expect(created.body.authors.map(({ name }) => name)).toEqual(['E2E Автор']);
    expect(created.body.genres.map(({ name }) => name)).toEqual(['Фантастика']);
    const publicCard = await api.book(created.body.id);
    expect(publicCard.status).toBe(200);
    expect(publicCard.body.title).toBe(title);
    const listed = await api.adminBooks(admin.accessToken, { q: title });
    expect(listed.status).toBe(200);
    expectSchema('booksPage', listed.body);
    expect(listed.body.total).toBe(1);
    expect(listed.body.items[0].id).toBe(created.body.id);
    expectProblem(await api.createBook(admin.accessToken, { ...data, title: `${title} дубль` }), 409, 'isbn_taken');
    const invalid = [
      { ...data, title: '   ' },
      { ...data, authors: [] },
      { ...data, authors: ['E2E Автор', 'e2e автор'] },
      { ...data, price: -1 },
      { ...data, price: 1.234 },
      { ...data, stock: 1.5 },
      { ...data, publisherId: '10000000-0000-4000-8000-000000000099' },
      { ...data, genreIds: ['30000000-0000-4000-8000-000000000099'] },
      { ...data, publicationYear: 0 },
      { ...data, publicationYear: 2101 },
      { ...data, unexpected: true },
    ];
    for (const payload of invalid) {
      expectProblem(await api.createBook(admin.accessToken, payload), 422, 'validation_failed');
    }
    expect((await api.deleteBook(admin.accessToken, created.body.id)).status).toBe(204);
  });

  test('администратор редактирует книгу через PUT, изменения видны в каталоге (200/404/422)', async ({ api, db }) => {
    const admin = await registerAdmin(api, db);
    const title = `E2E Книга для правки ${Date.now()}`;
    const data = adminBookInput(title);
    const created = await api.createBook(admin.accessToken, data);
    expect(created.status).toBe(201);
    const updatedTitle = `${title} — новое название`;
    const updatedData = {
      ...data, title: updatedTitle, price: 24.5, stock: 13,
      authors: ['E2E Новый Автор'], publicationYear: 2024,
    };
    const updated = await api.updateBook(admin.accessToken, created.body.id, updatedData);
    expect(updated.status).toBe(200);
    expectSchema('bookDetail', updated.body);
    expect(updated.body).toMatchObject({
      id: created.body.id, title: updatedTitle, price: 24.5, stock: 13, publicationYear: 2024,
    });
    expect(updated.body.authors.map(({ name }) => name)).toEqual(['E2E Новый Автор']);
    const card = await api.book(created.body.id);
    expect(card.body.title).toBe(updatedTitle);
    expect(card.body.price).toBe(24.5);
    expect((await api.adminBooks(admin.accessToken, { q: updatedTitle })).body.total).toBe(1);
    const missing = '40000000-0000-4000-8000-000000000099';
    expectProblem(await api.updateBook(admin.accessToken, missing, updatedData), 404, 'not_found');
    expectProblem(await api.updateBook(admin.accessToken, 'not-a-uuid', updatedData), 404, 'not_found');
    expectProblem(await api.updateBook(admin.accessToken, created.body.id, { ...updatedData, title: '' }), 422, 'validation_failed');
    expect((await api.deleteBook(admin.accessToken, created.body.id)).status).toBe(204);
  });

  test('удаление архивирует книгу, скрывает её из каталога и блокирует покупку из корзины', async ({ api, db }) => {
    const admin = await registerAdmin(api, db);
    const buyer = await api.registerBuyer();
    const created = await api.createBook(admin.accessToken, adminBookInput(`E2E Архив ${Date.now()}`));
    expect(created.status).toBe(201);
    const bookId = created.body.id;
    expect((await api.setCartItem(buyer.accessToken, bookId, 1)).status).toBe(200);
    expect((await api.deleteBook(admin.accessToken, bookId)).status).toBe(204);
    expect((await api.deleteBook(admin.accessToken, bookId)).status).toBe(204);
    const missing = '40000000-0000-4000-8000-000000000099';
    expectProblem(await api.deleteBook(admin.accessToken, missing), 404, 'not_found');
    expectProblem(await api.book(bookId), 404, 'not_found');
    expectProblem(await api.adminBook(admin.accessToken, bookId), 404, 'not_found');
    expect((await api.books({ q: created.body.title })).body.total).toBe(0);
    expect((await api.adminBooks(admin.accessToken, { q: created.body.title })).body.total).toBe(0);
    const cart = await api.cart(buyer.accessToken);
    expect(cart.status).toBe(200);
    expectSchema('cart', cart.body);
    expect(cart.body.items).toHaveLength(1);
    expect(cart.body.items[0].book).toMatchObject({ id: bookId, archived: true, stock: 0 });
    expectProblem(await api.setCartItem(buyer.accessToken, bookId, 2), 404, 'not_found');
    const order = await api.createOrder(buyer.accessToken);
    expectProblem(order, 409, 'insufficient_stock');
    expect(order.body.unavailableItems).toEqual([
      { bookId, title: created.body.title, requested: 1, available: 0 },
    ]);
    expect((await api.cart(buyer.accessToken)).body.items).toHaveLength(1);
    expect((await api.removeCartItem(buyer.accessToken, bookId)).status).toBe(204);
    expect((await api.cart(buyer.accessToken)).body.items).toEqual([]);
  });

  test('история заказа сохраняет название и цену после правки и архивирования книги', async ({ api, db }) => {
    const admin = await registerAdmin(api, db);
    const buyer = await api.registerBuyer();
    const originalTitle = `E2E Снимок ${Date.now()}`;
    const data = adminBookInput(originalTitle, { price: 33.3 });
    const created = await api.createBook(admin.accessToken, data);
    expect(created.status).toBe(201);
    expect((await api.setCartItem(buyer.accessToken, created.body.id, 2)).status).toBe(200);
    const order = await api.createOrder(buyer.accessToken);
    expect(order.status).toBe(201);
    expectSchema('order', order.body);
    const snapshot = [{
      bookId: created.body.id, title: originalTitle, quantity: 2, unitPrice: 33.3, lineTotal: 66.6,
    }];
    expect(order.body.items).toEqual(snapshot);
    expect((await api.updateBook(admin.accessToken, created.body.id, {
      ...data, title: `${originalTitle} изменено`, price: 99.99,
    })).status).toBe(200);
    expect((await api.deleteBook(admin.accessToken, created.body.id)).status).toBe(204);
    const history = await api.order(buyer.accessToken, order.body.id);
    expect(history.status).toBe(200);
    expect(history.body.items).toEqual(snapshot);
    const listed = await api.orders(buyer.accessToken);
    expect(listed.body.items[0].items).toEqual(snapshot);
  });

  test('админ-список поддерживает поиск, пагинацию и валидацию параметров', async ({ api, db }) => {
    const admin = await registerAdmin(api, db);
    const first = await api.adminBooks(admin.accessToken, { q: 'Тестовая книга', pageSize: 5, page: 1 });
    const second = await api.adminBooks(admin.accessToken, { q: 'Тестовая книга', pageSize: 5, page: 2 });
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expectSchema('booksPage', first.body);
    expectSchema('booksPage', second.body);
    expect(first.body).toMatchObject({ page: 1, pageSize: 5, total: 15 });
    expect(second.body).toMatchObject({ page: 2, pageSize: 5, total: 15 });
    expect(first.body.items).toHaveLength(5);
    expect(second.body.items).toHaveLength(5);
    const firstIds = new Set(first.body.items.map(({ id }) => id));
    expect(second.body.items.some(({ id }) => firstIds.has(id))).toBe(false);
    const byAuthor = await api.adminBooks(admin.accessToken, { q: 'Тестовый Автор' });
    expect(byAuthor.body.total).toBe(15);
    const none = await api.adminBooks(admin.accessToken, { q: 'E2E несуществующая книга' });
    expect(none.status).toBe(200);
    expect(none.body.total).toBe(0);
    expect(none.body.items).toEqual([]);
    for (const [params, field] of [[{ page: 0 }, 'page'], [{ pageSize: 101 }, 'pageSize'], [{ q: 'x'.repeat(201) }, 'q']]) {
      const invalid = await api.adminBooks(admin.accessToken, params);
      expectProblem(invalid, 400, 'bad_request');
      expect(invalid.body.errors.some((error) => error.field === field), `${JSON.stringify(params)} → ${field}`).toBe(true);
    }
  });
});
