import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class OrdersPage extends BasePage {
  constructor(page) {
    super(page);
    this.rows = page.locator('#shop .shop-row');
    this.status = page.locator('#shop .shop-success');
    this.total = page.locator('#shop .shop-total');
    this.error = page.locator('#shop p[role="alert"]');
    this.retry = page.getByRole('button', { name: 'Повторить запрос' });
    this.emptyMessage = page.getByText('У вас пока нет заказов.', { exact: true });
    this.pager = page.locator('#shop .shop-actions');
  }

  async goto() {
    await this.open('orders');
    await expect(this.page.locator('#shop h1')).toHaveText('Мои заказы');
  }

  async openOrder(orderId) {
    await this.open(`order/${orderId}`);
    await this.expectHeading(/Заказ/);
  }

  async openOrderFromList(orderNumber) {
    await this.page.getByRole('link', { name: `Заказ № ${orderNumber}` }).click();
    await this.expectHeading(/Заказ/);
  }
}
