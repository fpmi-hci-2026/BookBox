import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class AccountPage extends BasePage {
  constructor(page) {
    super(page);
    this.panel = page.locator('#shop .shop-panel');
    this.logoutButton = page.getByRole('button', { name: 'Выйти' });
  }

  async goto() {
    await this.open('account');
    await this.expectHeading('Аккаунт');
  }

  async displayName() {
    return this.panel.locator('p').first().textContent();
  }

  async email() {
    return this.panel.locator('p').nth(1).textContent();
  }

  async logout() {
    await this.logoutButton.click();
    await this.expectHeading('Каталог книг');
  }
}
