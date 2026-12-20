import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class CatalogPage extends BasePage {
  constructor(page) {
    super(page);
    this.catalog = page.locator('#catalog');
    this.results = page.locator('#results-body');
    this.cards = page.locator('#books > li');
    this.bookCount = page.locator('#book-count');
    this.resultRange = page.locator('#result-range');
    this.feedbackTitle = page.locator('#feedback-title');
    this.feedbackDetail = page.locator('#feedback-detail');
    this.retry = page.locator('#retry');
    this.searchInput = page.getByLabel('Название, автор или ISBN');
    this.searchButton = page.getByRole('button', { name: 'Найти книги' });
    this.filterToggle = page.locator('#filter-toggle');
    this.filters = page.locator('#catalog-filters');
    this.minPrice = page.getByLabel('Цена от');
    this.maxPrice = page.getByLabel('Цена до');
    this.priceError = page.locator('#price-error');
    this.pricePreset = page.locator('#price-preset');
    this.genre = page.locator('#genre');
    this.inStock = page.getByLabel('Только в наличии');
    this.apply = page.getByRole('button', { name: 'Применить' });
    this.reset = page.getByRole('button', { name: 'Сбросить' });
    this.sort = page.locator('#sort');
    this.newest = page.locator('#newest');
    this.chips = page.locator('#applied-filters button');
    this.pagination = page.locator('#pages');
    this.pageCounter = page.locator('#page-counter');
    this.previous = page.locator('#previous-page');
    this.next = page.locator('#next-page');
  }

  async goto() {
    await this.open('catalog');
    await this.expectHeading('Каталог книг');
    await this.waitForReady();
  }

  async waitForReady() {
    await expect(this.results).toHaveAttribute('aria-busy', 'false');
  }

  async waitForCards() {
    await expect(this.cards.first()).toBeVisible();
    await this.waitForReady();
  }

  async search(query) {
    await this.searchInput.fill(query);
    await this.searchButton.click();
    await this.waitForReady();
  }

  async openFilters() {
    if (await this.filterToggle.isVisible() && await this.filterToggle.getAttribute('aria-expanded') === 'false') {
      await this.filterToggle.click();
    }
  }

  async applyPrice(min, max) {
    await this.openFilters();
    await this.minPrice.fill(min);
    await this.maxPrice.fill(max);
    await this.apply.click();
    await this.waitForReady();
  }

  async clickPricePreset30() {
    await this.openFilters();
    await this.pricePreset.click();
  }

  async applyGenre(label) {
    await this.openFilters();
    await this.genre.selectOption({ label });
    await this.apply.click();
    await this.waitForReady();
  }

  async applyInStock() {
    await this.openFilters();
    await this.inStock.check();
    await this.apply.click();
    await this.waitForReady();
  }

  async sortBy(value) {
    await this.sort.selectOption(value);
    await this.waitForReady();
  }

  async toggleNewest() {
    await this.newest.click();
    await this.waitForReady();
  }

  async resetFilters() {
    await this.openFilters();
    await this.reset.click();
    await this.waitForReady();
  }

  async removeChip(text) {
    await this.chips.filter({ hasText: text }).click();
    await this.waitForReady();
  }

  async nextPage() {
    await this.next.click();
    await this.waitForReady();
  }

  async previousPage() {
    await this.previous.click();
    await this.waitForReady();
  }

  async titles() {
    return this.cards.locator('.book-title').allTextContents();
  }

  async prices() {
    const values = await this.cards.locator('.book-price span').allTextContents();
    return values.map((value) => Number(value.replace(/\s/g, '').replace(',', '.')));
  }

  async openBook(title) {
    await this.page.getByRole('link', { name: title, exact: true }).click();
    await expect(this.heading(title)).toBeVisible();
  }
}
