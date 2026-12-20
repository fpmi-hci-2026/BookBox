import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class CheckoutPage extends BasePage {
  constructor(page) {
    super(page);
    this.method = page.locator('#delivery-method');
    this.recipientName = page.locator('#shop-recipientName');
    this.city = page.locator('#shop-city');
    this.street = page.locator('#shop-street');
    this.house = page.locator('#shop-house');
    this.apartment = page.locator('#shop-apartment');
    this.gift = page.locator('#shop form input[type="checkbox"]');
    this.summary = page.locator('#shop .shop-summary');
    this.submitButton = page.getByRole('button', { name: 'Оформить заказ' });
    this.inlineError = page.locator('#shop form > p[role="alert"]');
    this.total = page.locator('#shop .shop-total');
  }

  async goto() {
    await this.open('checkout');
    await expect(this.page.locator('#shop h1')).toHaveText('Оформление заказа');
  }

  fieldError(name) {
    return this.page.locator(`#shop-${name}-error`);
  }

  async fillDelivery({ recipientName = '', city = '', street = '', house = '', apartment = '' } = {}) {
    await this.recipientName.fill(recipientName);
    await this.city.fill(city);
    await this.street.fill(street);
    await this.house.fill(house);
    await this.apartment.fill(apartment);
  }

  async selectMethod(value) {
    await this.method.selectOption(value);
  }

  async toggleGift() {
    await this.gift.check();
  }

  async summaryValues() {
    return this.summary.locator('dd').allTextContents();
  }

  async submit() {
    await this.submitButton.click();
  }
}
