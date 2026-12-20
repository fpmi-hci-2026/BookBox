import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class BookPage extends BasePage {
  constructor(page) {
    super(page);
    this.addButton = page.getByRole('button', { name: 'В корзину', exact: true });
    this.message = page.locator('#shop p.shop-success');
    this.error = page.locator('#shop p.shop-error[role="alert"]');
    this.total = page.locator('#shop .shop-total');
    this.detail = page.locator('#shop .book-detail');
  }

  async open(bookId) {
    await super.open(`book/${bookId}`);
    await expect(this.addButton).toBeVisible();
  }

  async openAndExpect(title, bookId) {
    await this.open(bookId);
    await this.expectHeading(title);
  }

  async addToCart() {
    await this.addButton.click();
  }
}
