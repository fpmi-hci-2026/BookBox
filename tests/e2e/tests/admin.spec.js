import { test, expect } from '../support/fixtures.js';
import { AdminPage } from '../pages/admin.page.js';
import { CatalogPage } from '../pages/catalog.page.js';
import { bookIds } from '../fixtures/test-data.js';

function uniqueTitle(prefix = 'E2E UI Книга') {
  return `${prefix} ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function uniqueIsbn() {
  return `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 17);
}

function bookPayload(title, overrides = {}) {
  return {
    title,
    authors: ['UI Автор'],
    publisherId: '10000000-0000-4000-8000-000000000001',
    genreIds: [],
    price: 19.9,
    stock: 7,
    isbn: null,
    publicationYear: 2026,
    description: 'Книга, созданная для UI-теста администратора.',
    preorderEnabled: false,
    ...overrides,
  };
}

async function createBookViaApi(api, admin, title, overrides = {}) {
  const created = await api.createBook(admin.accessToken, bookPayload(title, overrides));
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body;
}

async function deleteBookViaApi(api, admin, bookId) {
  const result = await api.deleteBook(admin.accessToken, bookId);
  expect(result.status).toBe(204);
}

test.describe('@admin Управление книгами администратора: доступ и навигация', () => {
  test('гость не видит ссылку управления, а прямой переход на #admin/books ведёт на вход', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#admin-link')).toBeHidden();
    await page.goto('/#admin/books');
    await expect(page.getByRole('heading', { level: 1, name: 'Вход' })).toBeVisible();
    await expect(page.getByText('Войдите, чтобы продолжить.')).toBeVisible();
    await expect(page.locator('#admin-link')).toBeHidden();
  });

  test('покупатель не видит административных элементов и получает отказ на #admin/books', async ({ buyerPage }) => {
    const catalog = new CatalogPage(buyerPage);
    await catalog.goto();
    await catalog.waitForCards();
    await expect(buyerPage.locator('#admin-link')).toBeHidden();

    await buyerPage.goto('/#account');
    await expect(buyerPage.getByRole('heading', { level: 1, name: 'Аккаунт' })).toBeVisible();
    await expect(buyerPage.locator('#shop').getByRole('link', { name: 'Управление книгами' })).toHaveCount(0);

    await buyerPage.goto('/#admin/books');
    await expect(buyerPage.getByRole('heading', { level: 1, name: 'Доступ запрещён' })).toBeVisible();
    await expect(buyerPage.getByText('Управление книгами доступно только администратору.')).toBeVisible();
    await expect(buyerPage.getByRole('link', { name: 'К каталогу' })).toBeVisible();

    await buyerPage.goto('/#admin/new');
    await expect(buyerPage.getByRole('heading', { level: 1, name: 'Доступ запрещён' })).toBeVisible();
  });

  test('администратор видит ссылку «Книги» в шапке и ссылку из аккаунта', async ({ adminPage }) => {
    await adminPage.goto('/');
    await expect(adminPage.locator('#admin-link')).toBeVisible();
    await expect(adminPage.locator('#admin-link')).toHaveText('Книги');
    await adminPage.locator('#admin-link').click();
    await expect(adminPage.getByRole('heading', { level: 1, name: 'Управление книгами' })).toBeVisible();

    await adminPage.goto('/#account');
    await expect(adminPage.getByRole('heading', { level: 1, name: 'Аккаунт' })).toBeVisible();
    await adminPage.locator('#shop').getByRole('link', { name: 'Управление книгами' }).click();
    await expect(adminPage.getByRole('heading', { level: 1, name: 'Управление книгами' })).toBeVisible();
  });

  test('список администратора поддерживает поиск, пустую выдачу и пагинацию', async ({ adminPage }) => {
    const admin = new AdminPage(adminPage);
    await admin.gotoList();
    await admin.waitForRows();
    await expect(admin.search).toBeVisible();
    await expect(admin.addLink).toBeVisible();

    await admin.searchFor('Тестовая книга');
    await expect(admin.total).toHaveText('Найдено книг: 15');
    await expect(admin.rows).toHaveCount(10);
    await expect(admin.pageInfo).toHaveText('1 из 2');
    const firstPageTitles = await admin.rows.locator('h2').allTextContents();

    await admin.nextPage();
    await expect(admin.pageInfo).toHaveText('2 из 2');
    await expect(admin.rows).toHaveCount(5);
    await expect(admin.search).toHaveValue('Тестовая книга');
    const secondPageTitles = await admin.rows.locator('h2').allTextContents();
    expect(secondPageTitles.filter((title) => firstPageTitles.includes(title))).toEqual([]);

    await admin.previousPage();
    await expect(admin.pageInfo).toHaveText('1 из 2');
    await expect(admin.total).toHaveText('Найдено книг: 15');

    await admin.searchFor('E2E несуществующая книга');
    await expect(admin.total).toHaveText('Найдено книг: 0');
    await expect(adminPage.getByText('Книги не найдены.')).toBeVisible();
    await expect(admin.list).toHaveCount(0);
  });

  test('неизвестный административный маршрут показывает страницу «Страница не найдена»', async ({ adminPage }) => {
    await adminPage.goto('/#admin/unknown');
    await expect(adminPage.getByRole('heading', { level: 1, name: 'Страница не найдена' })).toBeVisible();
    await adminPage.getByRole('link', { name: 'К списку книг' }).click();
    await expect(adminPage.getByRole('heading', { level: 1, name: 'Управление книгами' })).toBeVisible();
  });
});

test.describe('@admin Управление книгами администратора: CRUD через интерфейс', () => {
  test('администратор создаёт книгу через форму, она появляется в списке и публичном каталоге', async ({ adminPage, admin, api }) => {
    const page = new AdminPage(adminPage);
    const title = uniqueTitle();
    const isbn = uniqueIsbn();
    await page.gotoList();
    await page.addLink.click();
    await page.expectHeading('Новая книга');

    await page.fillBook({
      title,
      authors: ['UI Автор', 'Второй Автор'],
      publisher: 'Эксмо',
      price: '25,90',
      stock: 7,
      isbn,
      year: 2026,
      description: 'Описание из UI-теста.',
      genres: ['Фантастика'],
    });
    await page.submit();

    await page.expectHeading('Управление книгами');
    await expect(page.status).toHaveText('Книга создана.');
    await page.searchFor(title);
    await expect(page.total).toHaveText('Найдено книг: 1');
    const row = page.row(title);
    await expect(row).toBeVisible();
    await expect(row).toContainText('UI Автор, Второй Автор');
    await expect(row).toContainText('25,90 BYN');
    await expect(row).toContainText('В наличии: 7');

    const fromApi = await api.books({ q: title });
    expect(fromApi.status).toBe(200);
    expect(fromApi.body.total).toBe(1);
    const created = fromApi.body.items[0];
    expect(created).toMatchObject({ title, price: 25.9, stock: 7, isbn, archived: false });
    expect(created.authors.map(({ name }) => name)).toEqual(['UI Автор', 'Второй Автор']);
    expect(created.genres.map(({ name }) => name)).toEqual(['Фантастика']);

    await adminPage.goto(`/#book/${created.id}`);
    await expect(adminPage.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await deleteBookViaApi(api, admin, created.id);
  });

  test('форма создания показывает ошибки обязательных полей и снимает их после исправления', async ({ adminPage }) => {
    const page = new AdminPage(adminPage);
    await page.gotoNew();
    await page.fillBook({ title: '', authors: '', price: '-1', stock: '1.5', year: '3000' });
    await page.submit();

    await page.expectHeading('Новая книга');
    await page.expectFieldError('title', 'Введите название');
    await page.expectFieldError('authors', 'Укажите от 1 до 10 разных авторов');
    await page.expectFieldError('price', 'Введите цену от 0 до 99 999 999,99 BYN');
    await page.expectFieldError('stock', 'Введите целое количество от 0 до 2 147 483 647');
    await page.expectFieldError('publicationYear', 'Введите год от 1 до 2100');
    await expect(page.titleInput).toHaveAttribute('aria-invalid', 'true');
    await expect(page.titleInput).toBeFocused();
    await expect(page.year).toHaveAttribute('aria-invalid', 'true');

    await page.titleInput.fill('Исправленное название');
    await page.submit();
    await expect(page.fieldError('title')).toBeHidden();
    await expect(page.titleInput).toHaveAttribute('aria-invalid', 'false');
    await expect(page.fieldError('authors')).toBeVisible();
    await expect(page.authors).toBeFocused();
  });

  test('серверная ошибка дубликата ISBN показывается рядом с полем', async ({ adminPage, admin, api }) => {
    const page = new AdminPage(adminPage);
    const existingTitle = uniqueTitle('E2E UI Дубль');
    const isbn = uniqueIsbn();
    const existing = await createBookViaApi(api, admin, existingTitle, { isbn });
    try {
      await page.gotoNew();
      await page.fillBook({
        title: uniqueTitle('E2E UI Копия'),
        authors: ['UI Автор'],
        publisher: 'Эксмо',
        price: '10',
        stock: 1,
        isbn,
      });
      await page.submit();

      await page.expectHeading('Новая книга');
      await page.expectFieldError('isbn', 'Этот ISBN уже используется другой книгой, в том числе архивной.');
      await expect(page.isbn).toHaveAttribute('aria-invalid', 'true');
      await expect(page.inlineError).toBeVisible();
      await expect(page.inlineError).toHaveText('Проверьте отмеченные поля.');
    } finally {
      await deleteBookViaApi(api, admin, existing.id);
    }
  });

  test('администратор редактирует книгу, изменения видны в списке, карточке и API', async ({ adminPage, admin, api }) => {
    const page = new AdminPage(adminPage);
    const title = uniqueTitle('E2E UI Правка');
    const created = await createBookViaApi(api, admin, title, {
      authors: ['UI Автор'],
      genreIds: ['30000000-0000-4000-8000-000000000001'],
    });
    try {
      await page.gotoEdit(created.id);
      await expect(page.titleInput).toHaveValue(title);
      await expect(page.price).toHaveValue('19.9');
      await expect(page.stock).toHaveValue('7');
      await page.expectHeading('Редактирование книги');

      const updatedTitle = `${title} новое`;
      await page.fillBook({
        title: updatedTitle,
        authors: ['Новый Автор', 'Соавтор'],
        price: '55,50',
        stock: '9',
        year: '2024',
      });
      await page.page.getByRole('checkbox', { name: 'Роман', exact: true }).setChecked(false);
      await page.page.getByRole('checkbox', { name: 'Фантастика', exact: true }).setChecked(true);
      await page.submit();

      await page.expectHeading('Управление книгами');
      await expect(page.status).toHaveText('Изменения книги сохранены.');
      await page.searchFor(updatedTitle);
      await expect(page.total).toHaveText('Найдено книг: 1');
      const row = page.row(updatedTitle);
      await expect(row).toContainText('Новый Автор, Соавтор');
      await expect(row).toContainText('55,50 BYN');
      await expect(row).toContainText('В наличии: 9');

      const fromApi = await api.book(created.id);
      expect(fromApi.status).toBe(200);
      expect(fromApi.body).toMatchObject({ title: updatedTitle, price: 55.5, stock: 9, publicationYear: 2024 });
      expect(fromApi.body.authors.map(({ name }) => name)).toEqual(['Новый Автор', 'Соавтор']);
      expect(fromApi.body.genres.map(({ name }) => name)).toEqual(['Фантастика']);

      await adminPage.goto(`/#book/${created.id}`);
      await expect(adminPage.getByRole('heading', { level: 1, name: updatedTitle })).toBeVisible();
    } finally {
      await deleteBookViaApi(api, admin, created.id);
    }
  });

  test('удаление требует подтверждения, отмена сохраняет книгу, подтверждение архивирует её', async ({ adminPage, admin, api }) => {
    const page = new AdminPage(adminPage);
    const title = uniqueTitle('E2E UI Удаление');
    const created = await createBookViaApi(api, admin, title);

    await page.gotoList();
    await page.searchFor(title);
    await expect(page.total).toHaveText('Найдено книг: 1');
    const row = page.row(title);
    await row.getByRole('button', { name: `Удалить книгу «${title}»` }).click();
    await expect(row.locator('.admin-confirm')).toBeVisible();
    await expect(row.locator('.admin-confirm')).toContainText(`Удалить «${title}» из каталога? История заказов сохранится.`);
    await row.getByRole('button', { name: 'Отмена', exact: true }).click();
    await expect(row.locator('.admin-confirm')).toBeHidden();
    await expect(row).toBeVisible();
    expect((await api.book(created.id)).status).toBe(200);

    await page.deleteBook(title);
    await page.expectHeading('Управление книгами');
    await expect(page.status).toHaveText(`Книга «${title}» удалена из каталога.`);
    await page.searchFor(title);
    await expect(page.total).toHaveText('Найдено книг: 0');
    await expect(adminPage.getByText('Книги не найдены.')).toBeVisible();
    expect((await api.book(created.id)).status).toBe(404);
    expect((await api.adminBook(admin.accessToken, created.id)).status).toBe(404);
    expect((await api.book(bookIds.master)).status).toBe(200);
  });
});

test.describe('@mobile @admin Управление книгами на мобильном 375×812', () => {
  test('администратор открывает список и форму без горизонтальной прокрутки и создаёт книгу', async ({ adminPage, admin, api }) => {
    const page = new AdminPage(adminPage);
    expect(adminPage.viewportSize()).toEqual({ width: 375, height: 812 });
    await page.gotoList();
    await page.waitForRows();
    const listMetrics = await adminPage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(listMetrics.scrollWidth).toBeLessThanOrEqual(listMetrics.innerWidth);
    await expect(page.search).toBeVisible();

    await page.addLink.click();
    await page.expectHeading('Новая книга');
    const formMetrics = await adminPage.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(formMetrics.scrollWidth).toBeLessThanOrEqual(formMetrics.innerWidth);
    await expect(page.titleInput).toBeVisible();
    await expect(page.price).toBeVisible();
    await expect(page.publisher).toBeVisible();

    const title = uniqueTitle('E2E Mobile Книга');
    await page.fillBook({
      title,
      authors: ['Mobile Автор'],
      publisher: 'АСТ',
      price: '33,30',
      stock: 4,
    });
    await page.submit();
    await page.expectHeading('Управление книгами');
    await expect(page.status).toHaveText('Книга создана.');
    await page.searchFor(title);
    await expect(page.total).toHaveText('Найдено книг: 1');
    const created = (await api.books({ q: title })).body.items[0];
    expect(created).toMatchObject({ title, price: 33.3, stock: 4 });
    await deleteBookViaApi(api, admin, created.id);
  });
});
