import { test, expect } from '../support/fixtures.js';
import { BookPage } from '../pages/book.page.js';
import { CartPage } from '../pages/cart.page.js';
import { AuthPage } from '../pages/auth.page.js';
import { bookIds, bookTitles } from '../fixtures/test-data.js';

test.describe('Корзина: CRUD, ограничения и изоляция', () => {
  test('гость при добавлении книги перенаправляется на вход', async ({ page }) => {
    const book = new BookPage(page);
    await book.openAndExpect(bookTitles.master, bookIds.master);
    await book.addToCart();
    await expect(page.getByRole('heading', { level: 1, name: 'Вход' })).toBeVisible();
    await expect(page.getByText('Войдите, чтобы продолжить.')).toBeVisible();
  });

  test('новая корзина пуста', async ({ buyerPage }) => {
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await expect(cart.emptyMessage).toBeVisible();
    await expect(cart.page.getByRole('link', { name: 'Продолжить покупки' })).toBeVisible();
  });

  test('добавление книги из карточки обновляет счётчик и сообщение', async ({ buyerPage }) => {
    const book = new BookPage(buyerPage);
    await book.openAndExpect(bookTitles.master, bookIds.master);
    await book.addToCart();
    await expect(book.message).toHaveText('Книга добавлена в корзину.');
    await expect(buyerPage.locator('#cart-link')).toHaveText('Корзина (1)');
  });

  test('корзина отображает добавленную книгу, количество и стоимость', async ({ buyerPage }) => {
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await cart.emptyMessage.waitFor();
    const book = new BookPage(buyerPage);
    await book.openAndExpect(bookTitles.master, bookIds.master);
    await book.addToCart();
    await book.message.waitFor();
    await buyerPage.locator('#cart-link').click();
    await cart.expectHeading('Корзина');
    await expect(cart.rows).toHaveCount(1);
    await expect(cart.row(bookTitles.master)).toContainText('24,90 BYN');
    await expect(cart.quantity(bookTitles.master)).toHaveText('1');
    await expect(cart.total).toHaveText('Итого: 24,90 BYN');
    await expect(buyerPage.locator('#cart-link')).toHaveText('Корзина (1)');
  });

  test('увеличение и уменьшение количества пересчитывает итог', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.master, 1);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await cart.increase(bookTitles.master);
    await expect(cart.quantity(bookTitles.master)).toHaveText('2');
    await expect(cart.total).toHaveText('Итого: 49,80 BYN');
    await cart.decrease(bookTitles.master);
    await expect(cart.quantity(bookTitles.master)).toHaveText('1');
    await expect(cart.total).toHaveText('Итого: 24,90 BYN');
    await expect(cart.row(bookTitles.master).getByRole('button', { name: `Уменьшить количество «${bookTitles.master}»` })).toBeDisabled();
  });

  test('удаление позиции очищает корзину', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.master, 1);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await cart.remove(bookTitles.master);
    await expect(cart.emptyMessage).toBeVisible();
    await expect(buyerPage.locator('#cart-link')).toHaveText('Корзина');
  });

  test('кнопка увеличения блокируется на остатке 1 экземпляр', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.deadSouls, 1);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await expect(cart.quantity(bookTitles.deadSouls)).toHaveText('1');
    await expect(cart.row(bookTitles.deadSouls).getByRole('button', { name: `Увеличить количество «${bookTitles.deadSouls}»` })).toBeDisabled();
    await expect(cart.row(bookTitles.deadSouls).getByRole('button', { name: `Уменьшить количество «${bookTitles.deadSouls}»` })).toBeDisabled();
  });

  test('корзина сохраняется после перезагрузки страницы', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.nineteen, 2);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await buyerPage.reload();
    await cart.expectHeading('Корзина');
    await expect(cart.row(bookTitles.nineteen)).toBeVisible();
    await expect(cart.quantity(bookTitles.nineteen)).toHaveText('2');
  });

  test('корзина другого покупателя изолирована', async ({ buyerPage, api }) => {
    const other = await api.registerBuyer();
    await api.setCartItem(other.accessToken, bookIds.master, 3);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await expect(cart.emptyMessage).toBeVisible();
    await expect(cart.rows).toHaveCount(0);
    const otherCart = await api.cart(other.accessToken);
    expect(otherCart.body.totalQuantity).toBe(3);
  });

  test('товар, подготовленный через API, отображается в UI-корзине', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.pride, 1);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await expect(cart.row(bookTitles.pride)).toBeVisible();
    await expect(cart.total).toHaveText('Итого: 32,00 BYN');
    await expect(cart.checkoutLink).toBeVisible();
  });

  test('после входа с охраняемого маршрута корзина открывается без повторного действия', async ({ page, api }) => {
    const user = await api.registerBuyer();
    await api.setCartItem(user.accessToken, bookIds.master, 1);
    await page.goto('/#cart');
    const auth = new AuthPage(page);
    await auth.login(user.email, user.password);
    const cart = new CartPage(page);
    await cart.expectHeading('Корзина');
    await expect(cart.row(bookTitles.master)).toBeVisible();
  });
});
