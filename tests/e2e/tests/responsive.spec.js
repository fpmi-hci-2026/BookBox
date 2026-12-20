import { test, expect } from '../support/fixtures.js';
import { CatalogPage } from '../pages/catalog.page.js';

test.describe('@mobile Адаптивная навигация и раскладка 375×812', () => {
  test('мобильный viewport показывает кнопку фильтров, а панель скрыта до нажатия', async ({ page }) => {
    expect(page.viewportSize()).toEqual({ width: 375, height: 812 });
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await expect(catalog.filterToggle).toBeVisible();
    await expect(catalog.filterToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(catalog.filters).toBeHidden();
    await catalog.filterToggle.click();
    await expect(catalog.filterToggle).toHaveAttribute('aria-expanded', 'true');
    await expect(catalog.filters).toBeVisible();
  });

  test('применение фильтра на мобильном закрывает панель и обновляет выдачу', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await catalog.openFilters();
    await catalog.minPrice.fill('');
    await catalog.maxPrice.fill('30');
    await catalog.apply.click();
    await catalog.waitForReady();
    await expect(catalog.filters).toBeHidden();
    await expect(catalog.filterToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(catalog.bookCount).toHaveText('3 книги');
    await expect(catalog.filterToggle).toContainText('Фильтры · 1');
  });

  test('мобильная шапка и каталог не создают горизонтальную прокрутку', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
    for (const name of ['Каталог', 'Корзина', 'Заказы', 'Войти']) {
      await expect(page.locator('.site-nav').getByRole('link', { name, exact: true })).toBeVisible();
    }
    await expect(page.locator('#search-input')).toBeVisible();
  });

  test('на мобильном каталог строится в две колонки', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    const boxes = await catalog.cards.evaluateAll((cards) => cards.slice(0, 3).map((card) => {
      const box = card.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width };
    }));
    expect(boxes[0].y).toBeCloseTo(boxes[1].y, 0);
    expect(boxes[2].y).toBeGreaterThan(boxes[0].y + 20);
    expect(boxes[0].x).toBeLessThan(boxes[1].x);
    expect(boxes[0].width).toBeLessThan(200);
  });
});

test.describe('Десктопная раскладка 1440×900', () => {
  test('на десктопе фильтры всегда видны, а кнопка-переключатель скрыта', async ({ page }) => {
    expect(page.viewportSize()).toEqual({ width: 1440, height: 900 });
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await expect(catalog.filterToggle).toBeHidden();
    await expect(catalog.filters).toBeVisible();
    await expect(catalog.minPrice).toBeVisible();
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  });

  test('на десктопе каталог строится в четыре колонки', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    const boxes = await catalog.cards.evaluateAll((cards) => cards.slice(0, 5).map((card) => {
      const box = card.getBoundingClientRect();
      return { x: box.x, y: box.y };
    }));
    expect(new Set(boxes.slice(0, 4).map(({ y }) => Math.round(y))).size).toBe(1);
    expect(boxes[4].y).toBeGreaterThan(boxes[0].y + 20);
  });
});
