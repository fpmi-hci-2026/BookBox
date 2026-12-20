import AxeBuilder from '@axe-core/playwright';
import { test, expect } from '../support/fixtures.js';
import { AuthPage } from '../pages/auth.page.js';
import { CartPage } from '../pages/cart.page.js';
import { CheckoutPage } from '../pages/checkout.page.js';
import { CatalogPage } from '../pages/catalog.page.js';
import { AdminPage } from '../pages/admin.page.js';
import { bookIds } from '../fixtures/test-data.js';

async function analyze(page) {
  return new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
}

function expectNoViolations(results) {
  const summary = results.violations.map(({ id, impact, help, nodes }) => ({
    id,
    impact,
    help,
    targets: nodes.map(({ target }) => target),
  }));
  expect(summary).toEqual([]);
}

test.describe('@a11y Доступность ключевых экранов', () => {
  test('каталог не содержит нарушений WCAG A/AA', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    expectNoViolations(await analyze(page));
  });

  test('страница входа не содержит нарушений WCAG A/AA', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openLogin();
    expectNoViolations(await analyze(page));
  });

  test('корзина с товаром не содержит нарушений WCAG A/AA', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.master, 1);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await expect(cart.row('Мастер и Маргарита')).toBeVisible();
    expectNoViolations(await analyze(buyerPage));
  });

  test('ошибки формы заказа связаны с полями и не создают нарушений', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.test06, 1);
    const checkout = new CheckoutPage(buyerPage);
    await checkout.goto();
    await checkout.fillDelivery({});
    await checkout.submit();
    await expect(checkout.fieldError('city')).toBeVisible();
    await expect(checkout.city).toHaveAttribute('aria-describedby', 'shop-city-error');
    await expect(checkout.city).toHaveAttribute('aria-invalid', 'true');
    expectNoViolations(await analyze(buyerPage));
  });

  test('административный список книг не содержит нарушений WCAG A/AA', async ({ adminPage }) => {
    const admin = new AdminPage(adminPage);
    await admin.gotoList();
    await admin.waitForRows();
    expectNoViolations(await analyze(adminPage));
  });

  test('форма создания книги с ошибками валидации не содержит нарушений WCAG A/AA', async ({ adminPage }) => {
    const admin = new AdminPage(adminPage);
    await admin.gotoNew();
    await admin.fillBook({ title: '', price: '-1', stock: '1.5' });
    await admin.submit();
    await expect(admin.fieldError('title')).toBeVisible();
    await expect(admin.titleInput).toHaveAttribute('aria-invalid', 'true');
    expectNoViolations(await analyze(adminPage));
  });

  test('skip-link доступен с клавиатуры и переводит фокус в каталог', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#books > li').first()).toBeVisible();
    await expect(page.locator('#results-body')).toHaveAttribute('aria-busy', 'false');
    await page.keyboard.press('Tab');
    await expect(page.locator('#skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#catalog')).toBeFocused();
  });
});

test.describe('@mobile @a11y Мобильный каталог', () => {
  test('мобильный каталог не содержит нарушений WCAG A/AA', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    expectNoViolations(await analyze(page));
  });
});
