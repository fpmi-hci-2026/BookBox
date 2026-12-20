import { test, expect } from '../support/fixtures.js';
import { CatalogPage } from '../pages/catalog.page.js';
import { AuthPage } from '../pages/auth.page.js';
import { CartPage } from '../pages/cart.page.js';
import { bookIds } from '../fixtures/test-data.js';

const screenshotOptions = {
  animations: 'disabled',
  caret: 'hide',
  maxDiffPixelRatio: 0.03,
  threshold: 0.25,
};

async function waitForFonts(page) {
  await page.evaluate(() => document.fonts.ready);
}

test.describe('@visual Визуальное регрессионное тестирование', () => {
  test('каталог на десктопе соответствует эталону', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await waitForFonts(page);
    await expect(page).toHaveScreenshot('catalog-desktop.png', { ...screenshotOptions, fullPage: true });
  });

  test('страница входа соответствует эталону', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openLogin();
    await waitForFonts(page);
    await expect(page).toHaveScreenshot('login-desktop.png', screenshotOptions);
  });

  test('корзина с книгой соответствует эталону', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.master, 1);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await expect(cart.row('Мастер и Маргарита')).toBeVisible();
    await waitForFonts(buyerPage);
    await expect(buyerPage).toHaveScreenshot('cart-desktop.png', screenshotOptions);
  });
});

test.describe('@mobile @visual Мобильные эталоны', () => {
  test('каталог на мобильном 375×812 соответствует эталону', async ({ page }) => {
    const catalog = new CatalogPage(page);
    await catalog.goto();
    await catalog.waitForCards();
    await waitForFonts(page);
    await expect(page).toHaveScreenshot('catalog-mobile.png', { ...screenshotOptions, fullPage: true });
  });
});
