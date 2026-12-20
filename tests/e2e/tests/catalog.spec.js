import { test, expect } from '../support/fixtures.js';
import { CatalogPage } from '../pages/catalog.page.js';
import { bookTitles, catalogSize } from '../fixtures/test-data.js';

test.describe('Каталог: поиск, фильтры, сортировка и пагинация', () => {
  test('первая страница каталога показывает 8 из 20 книг и диапазон', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await expect(catalog.bookCount).toHaveText(`${catalogSize} книг`);
    await expect(catalog.resultRange).toHaveText(`1–8 из ${catalogSize}`);
    await expect(catalog.cards).toHaveCount(8);
    await expect(catalog.pageCounter).toHaveText('1 из 3');
    await expect(catalog.previous).toBeDisabled();
    await expect(catalog.next).toBeEnabled();
  });

  test('поиск по названию через кнопку находит одну книгу', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.search(bookTitles.dune);
    await expect(catalog.cards).toHaveCount(1);
    await expect(catalog.cards.locator('.book-title')).toHaveText(bookTitles.dune);
    await expect(catalog.bookCount).toHaveText('1 книга');
  });

  test('поиск по автору через Enter находит книгу Булгакова', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.searchInput.fill('Булгаков');
    await catalog.searchInput.press('Enter');
    await catalog.waitForReady();
    await expect(catalog.cards).toHaveCount(1);
    await expect(catalog.cards.locator('.book-title')).toHaveText(bookTitles.master);
  });

  test('поиск по ISBN находит книгу', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.search('978-5-04-118123-4');
    await expect(catalog.cards).toHaveCount(1);
    await expect(catalog.cards.locator('.book-title')).toHaveText(bookTitles.master);
  });

  test('пустой результат показывает состояние «Книги не найдены»', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.search('Несуществующая книга');
    await expect(catalog.feedbackTitle).toHaveText('Книги не найдены');
    await expect(catalog.feedbackDetail).toHaveText('Измените запрос или сбросьте фильтры.');
    await expect(catalog.cards).toHaveCount(0);
    await expect(catalog.pagination).toBeHidden();
  });

  test('пресет «До 30 BYN» и фильтр цены возвращают 3 книги', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.clickPricePreset30();
    await expect(catalog.pricePreset).toHaveAttribute('aria-pressed', 'true');
    await expect(catalog.maxPrice).toHaveValue('30');
    await catalog.apply.click();
    await catalog.waitForReady();
    await expect(catalog.bookCount).toHaveText('3 книги');
    const titles = await catalog.titles();
    expect(titles).toHaveLength(3);
    expect(titles).not.toContain(bookTitles.dune);
    expect((await catalog.prices()).every((price) => price <= 30)).toBe(true);
  });

  test('нечисловая цена отклоняется с сообщением об ошибке', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.applyPrice('abc', '');
    await expect(catalog.priceError).toBeVisible();
    await expect(catalog.priceError).toHaveText('Укажите цену от 0. Верхняя граница должна быть не ниже нижней.');
    await expect(catalog.minPrice).toHaveAttribute('aria-invalid', 'true');
    await expect(catalog.maxPrice).toHaveAttribute('aria-invalid', 'true');
  });

  test('нижняя граница выше верхней отклоняется', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.applyPrice('50', '10');
    await expect(catalog.priceError).toBeVisible();
    await expect(catalog.maxPrice).toBeFocused();
    await expect(catalog.cards).toHaveCount(8);
  });

  test('минимальная цена фильтрует каталог без верхней границы', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.applyPrice('40', '');
    await expect(catalog.bookCount).toHaveText('7 книг');
    expect((await catalog.prices()).every((price) => price >= 40)).toBe(true);
  });

  test('максимальная цена 32 BYN включает граничное значение', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.applyPrice('', '32');
    await expect(catalog.bookCount).toHaveText('6 книг');
    expect((await catalog.prices()).every((price) => price <= 32)).toBe(true);
  });

  test('фильтр по жанру «Фантастика» оставляет одну книгу', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.applyGenre('Фантастика');
    await expect(catalog.cards).toHaveCount(1);
    await expect(catalog.cards.locator('.book-title')).toHaveText(bookTitles.dune);
    await expect(catalog.chips.filter({ hasText: 'Фантастика' })).toBeVisible();
  });

  test('фильтр «Только в наличии» исключает книгу с нулевым остатком', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.applyInStock();
    await expect(catalog.bookCount).toHaveText('19 книг');
    await expect(catalog.chips.filter({ hasText: 'В наличии' })).toBeVisible();
    await catalog.search(bookTitles.dune);
    await expect(catalog.feedbackTitle).toHaveText('Книги не найдены');
  });

  test('сортировка по возрастанию цены ставит 1984 первым', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.sortBy('price_asc');
    await expect(catalog.cards.first().locator('.book-title')).toHaveText(bookTitles.nineteen);
    expect(await catalog.prices()).toEqual([...await catalog.prices()].sort((a, b) => a - b));
  });

  test('сортировка по убыванию цены ставит самую дорогую книгу первой', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.sortBy('price_desc');
    await expect(catalog.cards.first().locator('.book-title')).toHaveText(bookTitles.dune);
    const prices = await catalog.prices();
    expect(prices[0]).toBe(47.5);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
  });

  test('сортировка по названию и кнопка «Новинки» работают через UI', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.sortBy('title');
    await expect(catalog.cards.first().locator('.book-title')).toHaveText(bookTitles.nineteen);
    await catalog.toggleNewest();
    await expect(catalog.newest).toHaveAttribute('aria-pressed', 'true');
    await expect(catalog.sort).toHaveValue('newest');
    await expect(catalog.cards.first().locator('.book-title')).toHaveText(bookTitles.test06);
  });

  test('пагинация вперёд и назад сохраняет корректные диапазоны', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.nextPage();
    await expect(catalog.pageCounter).toHaveText('2 из 3');
    await expect(catalog.resultRange).toHaveText('9–16 из 20');
    await expect(catalog.previous).toBeEnabled();
    await expect(catalog.next).toBeEnabled();
    await catalog.nextPage();
    await expect(catalog.pageCounter).toHaveText('3 из 3');
    await expect(catalog.resultRange).toHaveText('17–20 из 20');
    await expect(catalog.cards).toHaveCount(4);
    await expect(catalog.next).toBeDisabled();
    await catalog.previousPage();
    await expect(catalog.pageCounter).toHaveText('2 из 3');
  });

  test('чип поиска и чип цены снимают соответствующий фильтр', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.search(bookTitles.dune);
    await expect(catalog.cards).toHaveCount(1);
    await catalog.removeChip('Поиск: Дюна');
    await expect(catalog.cards).toHaveCount(8);
    await expect(catalog.searchInput).toHaveValue('');

    await catalog.applyPrice('', '30');
    await expect(catalog.chips.filter({ hasText: 'Цена' })).toBeVisible();
    await catalog.removeChip('Цена');
    await expect(catalog.cards).toHaveCount(8);
    await expect(catalog.chips).toHaveCount(0);
  });

  test('сброс фильтров очищает применённые условия', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.applyPrice('', '30');
    await catalog.applyGenre('Фантастика');
    await expect(catalog.chips).toHaveCount(2);
    await catalog.resetFilters();
    await expect(catalog.chips).toHaveCount(0);
    await expect(catalog.cards).toHaveCount(8);
  });

  test('во время загрузки видны индикатор и aria-busy', async ({ page }) => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route('**/v1/books?**', async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('/');
    await expect(page.locator('#feedback-title')).toHaveText('Загружаем каталог…');
    await expect(page.locator('#results-body')).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('#books')).toBeHidden();
    release();
    await expect(page.locator('#books > li').first()).toBeVisible();
    await expect(page.locator('#results-body')).toHaveAttribute('aria-busy', 'false');
  });

  test('ошибка сервера показывает состояние ошибки и кнопка «Повторить запрос» восстанавливает каталог', async ({ page }) => {
    let fail = true;
    await page.route('**/v1/books?**', async (route) => {
      if (fail) {
        await route.fulfill({
          status: 500,
          contentType: 'application/problem+json',
          body: JSON.stringify({ title: 'Ошибка сервера', status: 500 }),
        });
      } else {
        await route.continue();
      }
    });
    await page.goto('/');
    const catalog = new CatalogPage(page);
    await expect(catalog.feedbackTitle).toHaveText('Не удалось загрузить каталог');
    await expect(catalog.feedbackDetail).toHaveText('Проверьте соединение и повторите запрос.');
    await expect(catalog.retry).toBeVisible();
    fail = false;
    await catalog.retry.click();
    await catalog.waitForCards();
    await expect(catalog.cards.first()).toBeVisible();
    await expect(catalog.retry).toBeHidden();
  });
});
