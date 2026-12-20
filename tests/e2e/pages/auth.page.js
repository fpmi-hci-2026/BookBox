import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class AuthPage extends BasePage {
  constructor(page) {
    super(page);
    this.email = page.locator('#shop-email');
    this.password = page.locator('#shop-password');
    this.displayName = page.locator('#shop-displayName');
    this.loginButton = page.getByRole('button', { name: 'Войти', exact: true });
    this.registerButton = page.getByRole('button', { name: 'Создать аккаунт', exact: true });
    this.inlineError = page.locator('#shop form > p[role="alert"]');
    this.form = page.locator('#shop form');
    this.accountLink = page.locator('#account-link');
    this.cartLink = page.locator('#cart-link');
  }

  async openLogin() {
    await this.open('login');
    await this.expectHeading('Вход');
  }

  async openRegister() {
    await this.open('register');
    await this.expectHeading('Регистрация');
  }

  async fillLogin(email, password) {
    await this.email.fill(email);
    await this.password.fill(password);
  }

  async submitLogin() {
    await this.loginButton.click();
  }

  async login(email, password) {
    await this.fillLogin(email, password);
    await this.submitLogin();
  }

  async register(name, email, password) {
    await this.displayName.fill(name);
    await this.email.fill(email);
    await this.password.fill(password);
    await this.registerButton.click();
  }

  fieldError(name) {
    return this.page.locator(`#shop-${name}-error`);
  }

  async expectFieldError(name, text) {
    await expect(this.fieldError(name)).toBeVisible();
    if (text) await expect(this.fieldError(name)).toContainText(text);
  }

  async expectInlineError(text) {
    await expect(this.inlineError).toBeVisible();
    if (text) await expect(this.inlineError).toContainText(text);
  }
}
