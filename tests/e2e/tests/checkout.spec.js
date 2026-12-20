import { test, expect } from '../support/fixtures.js';
import { CheckoutPage } from '../pages/checkout.page.js';
import { OrdersPage } from '../pages/orders.page.js';
import { CartPage } from '../pages/cart.page.js';
import { delivery, bookIds, bookTitles } from '../fixtures/test-data.js';

test.describe('Оформление заказа и история', () => {
  test('оформление с пустой корзиной сообщает об этом', async ({ buyerPage }) => {
    const checkout = new CheckoutPage(buyerPage);
    await checkout.goto();
    await expect(buyerPage.getByText('Корзина пуста.', { exact: true })).toBeVisible();
    await expect(buyerPage.getByRole('link', { name: 'К каталогу' })).toBeVisible();
  });

  test('сводка заказа рассчитывает доставку, самовывоз и подарочную упаковку', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.test06, 1);
    const checkout = new CheckoutPage(buyerPage);
    await checkout.goto();
    await expect(checkout.summary.locator('dd')).toHaveText(['31,00 BYN', '5,00 BYN', '0,00 BYN', '36,00 BYN']);
    await checkout.selectMethod('pickup');
    await expect(checkout.summary.locator('dd')).toHaveText(['31,00 BYN', '0,00 BYN', '0,00 BYN', '31,00 BYN']);
    await checkout.toggleGift();
    await expect(checkout.summary.locator('dd')).toHaveText(['31,00 BYN', '0,00 BYN', '3,00 BYN', '34,00 BYN']);
  });

  test('валидация обязательных полей доставки показывает ошибки и фокус', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.test07, 1);
    const checkout = new CheckoutPage(buyerPage);
    await checkout.goto();
    await expect(checkout.recipientName).toHaveValue('E2E Покупатель');
    await checkout.fillDelivery({ recipientName: '   ', city: '', street: '  ', house: '' });
    await checkout.submit();
    await expect(checkout.fieldError('recipientName')).toHaveText('Заполните поле «Имя получателя».');
    await expect(checkout.fieldError('city')).toHaveText('Заполните поле «Город».');
    await expect(checkout.fieldError('street')).toHaveText('Заполните поле «Улица».');
    await expect(checkout.fieldError('house')).toHaveText('Заполните поле «Дом».');
    await expect(checkout.fieldError('apartment')).toBeHidden();
    await expect(checkout.recipientName).toHaveAttribute('aria-invalid', 'true');
    await expect(checkout.recipientName).toBeFocused();
  });

  test('успешный заказ очищает корзину, показывает подтверждение и появляется в истории', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.test08, 1);
    const cart = new CartPage(buyerPage);
    await cart.goto();
    await cart.openCheckout();
    const checkout = new CheckoutPage(buyerPage);
    await checkout.fillDelivery(delivery);
    await checkout.submit();
    await checkout.expectHeading('Заказ оформлен');
    await expect(checkout.page.locator('.shop-success')).toHaveText('Ожидает оплаты');
    await expect(buyerPage.getByText('Тестовая книга 08 × 1')).toBeVisible();
    await expect(buyerPage.locator('.shop-total')).toHaveText('Итого: 38,00 BYN');
    await expect(buyerPage.locator('#cart-link')).toHaveText('Корзина');
    const orderId = new URL(buyerPage.url()).hash.replace('#order/', '');
    expect(orderId).toMatch(/^[0-9a-f-]{36}$/);
    const history = await api.orders(buyer.accessToken);
    expect(history.body.total).toBe(1);
    expect(history.body.items[0].id).toBe(orderId);
    expect(history.body.items[0].total).toBe(38);
    expect(history.body.items[0].delivery.recipientName).toBe(delivery.recipientName);
    await buyerPage.getByRole('link', { name: 'К моим заказам' }).click();
    const orders = new OrdersPage(buyerPage);
    await orders.expectHeading('Мои заказы');
    await expect(orders.rows).toHaveCount(1);
    await expect(orders.rows.first()).toContainText(`Заказ № ${orderId.slice(0, 8).toUpperCase()}`);
  });

  test('заказ с почтой и подарочной упаковкой учитывает обе операции в итоге', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.test10, 2);
    const checkout = new CheckoutPage(buyerPage);
    await checkout.goto();
    await checkout.selectMethod('post');
    await checkout.toggleGift();
    await expect(checkout.summary.locator('dd')).toHaveText(['70,00 BYN', '4,00 BYN', '3,00 BYN', '77,00 BYN']);
    await checkout.fillDelivery({ ...delivery, method: 'post' });
    await checkout.submit();
    await checkout.expectHeading('Заказ оформлен');
    const orderId = new URL(buyerPage.url()).hash.replace('#order/', '');
    const order = await api.order(buyer.accessToken, orderId);
    expect(order.body.total).toBe(77);
    expect(order.body.giftWrap).toBe(true);
    expect(order.body.delivery.method).toBe('post');
  });

  test('нехватка остатка показывает сообщение и не создаёт заказ', async ({ buyerPage, buyer, api, db }) => {
    await api.setCartItem(buyer.accessToken, bookIds.test09, 2);
    await db.query('UPDATE books SET stock = 1 WHERE id = $1', [bookIds.test09]);
    try {
      const checkout = new CheckoutPage(buyerPage);
      await checkout.goto();
      await checkout.fillDelivery(delivery);
      await checkout.submit();
      await expect(checkout.inlineError).toContainText('Недостаточно книг: Тестовая книга 09 (доступно: 1).');
      await expect(checkout.heading('Оформление заказа')).toBeVisible();
      const orders = await api.orders(buyer.accessToken);
      expect(orders.body.total).toBe(0);
      const cart = await api.cart(buyer.accessToken);
      expect(cart.body.totalQuantity).toBe(2);
    } finally {
      await db.query('UPDATE books SET stock = 1000 WHERE id = $1', [bookIds.test09]);
    }
  });

  test('карточка заказа показывает статус, адрес, позиции и сумму', async ({ buyerPage, buyer, api }) => {
    await api.setCartItem(buyer.accessToken, bookIds.test11, 1);
    const created = await api.createOrder(buyer.accessToken, { delivery: { ...delivery, apartment: '7' }, giftWrap: true });
    expect(created.status).toBe(201);
    const orders = new OrdersPage(buyerPage);
    await orders.openOrder(created.body.id);
    await expect(orders.heading(`Заказ № ${created.body.id.slice(0, 8).toUpperCase()}`)).toBeVisible();
    await expect(orders.status).toHaveText('Ожидает оплаты');
    await expect(buyerPage.getByText('Минск, Книжная, 12, 7')).toBeVisible();
    await expect(buyerPage.getByText('Тестовая книга 11 × 1')).toBeVisible();
    await expect(orders.total).toHaveText('Итого: 44,00 BYN');
  });

  test('чужой заказ недоступен по прямому URL', async ({ buyerPage, api }) => {
    const owner = await api.registerBuyer();
    await api.setCartItem(owner.accessToken, bookIds.test12, 1);
    const created = await api.createOrder(owner.accessToken);
    expect(created.status).toBe(201);
    const orders = new OrdersPage(buyerPage);
    await buyerPage.goto(`/#order/${created.body.id}`);
    await expect(buyerPage.getByRole('heading', { level: 1, name: 'Заказ' })).toBeVisible();
    await expect(orders.error).toHaveText('Эта страница недоступна.');
    await expect(orders.retry).toBeVisible();
  });

  test('некорректный идентификатор заказа показывает страницу недоступности', async ({ buyerPage }) => {
    await buyerPage.goto('/#order/not-a-uuid');
    await expect(buyerPage.getByRole('heading', { level: 1, name: 'Заказ' })).toBeVisible();
    await expect(buyerPage.locator('#shop p[role="alert"]')).toHaveText('Эта страница недоступна.');
  });

  test('история заказов нового пользователя пуста', async ({ buyerPage }) => {
    const orders = new OrdersPage(buyerPage);
    await orders.goto();
    await expect(orders.emptyMessage).toBeVisible();
    await expect(buyerPage.getByRole('link', { name: 'К каталогу' })).toBeVisible();
  });
});
