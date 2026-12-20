import { expect } from '@playwright/test';

export class BasePage {
  constructor(page) {
    this.page = page;
  }

  async open(hash = '') {
    await this.page.goto(hash ? `/#${hash}` : '/');
  }

  heading(name, options = {}) {
    return this.page.getByRole('heading', { level: 1, name, exact: true, ...options });
  }

  async expectHeading(name, options = {}) {
    await expect(this.heading(name, options)).toBeVisible();
  }
}
