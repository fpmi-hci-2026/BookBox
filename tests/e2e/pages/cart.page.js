import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class CartPage extends BasePage {
  constructor(page) {
    super(page);
    this.rows = page.locator('#shop .shop-row');
    this.total = page.locator('#shop .shop-total');
    this.error = page.locator('#shop p.shop-error[role="alert"]');
    this.checkoutLink = page.getByRole('link', { name: 'Оформить заказ' });
    this.continueLink = page.getByRole('link', { name: 'Продолжить покупки' });
    this.emptyMessage = page.getByText('Корзина пуста.', { exact: true });
  }

  async goto() {
    await this.open('cart');
    await this.expectHeading('Корзина');
  }

  async waitForLoaded() {
    await expect(this.page.locator('#shop h1')).toHaveText('Корзина');
  }

  row(title) {
    return this.rows.filter({ has: this.page.getByRole('link', { name: title, exact: true }) });
  }

  quantity(title) {
    return this.row(title).locator('output');
  }

  async increase(title) {
    await this.row(title).getByRole('button', { name: `Увеличить количество «${title}»` }).click();
  }

  async decrease(title) {
    await this.row(title).getByRole('button', { name: `Уменьшить количество «${title}»` }).click();
  }

  async remove(title) {
    await this.row(title).getByRole('button', { name: `Удалить «${title}»` }).click();
  }

  async openCheckout() {
    await this.checkoutLink.click();
    await this.expectHeading('Оформление заказа');
  }
}
