import { expect } from '@playwright/test';
import { BasePage } from './base.page.js';

export class AdminPage extends BasePage {
  constructor(page) {
    super(page);
    this.panel = page.locator('#shop');
    this.adminLink = page.locator('#admin-link');
    this.search = page.locator('#admin-search');
    this.searchButton = page.getByRole('button', { name: 'Найти' });
    this.addLink = page.getByRole('link', { name: 'Добавить книгу' });
    this.list = page.locator('#shop ul.shop-list');
    this.rows = this.list.locator(':scope > li');
    this.status = page.locator('#shop [role="status"].shop-success');
    this.total = page.locator('#shop').getByText(/^Найдено книг: \d+$/);
    this.pageInfo = page.locator('#shop').getByText(/^\d+ из \d+$/);
    this.form = page.locator('#shop form.admin-form');
    this.inlineError = this.form.locator(':scope > p[role="alert"]');
    this.titleInput = page.locator('#admin-title');
    this.authors = page.locator('#admin-authors');
    this.publisher = page.locator('#admin-publisherId');
    this.price = page.locator('#admin-price');
    this.stock = page.locator('#admin-stock');
    this.isbn = page.locator('#admin-isbn');
    this.year = page.locator('#admin-publicationYear');
    this.description = page.locator('#admin-description');
    this.preorder = page.locator('#admin-preorder');
  }

  async gotoList() {
    await this.open('admin/books');
    await this.expectHeading('Управление книгами');
  }

  async gotoNew() {
    await this.open('admin/new');
    await this.expectHeading('Новая книга');
  }

  async gotoEdit(bookId) {
    await this.open(`admin/edit/${bookId}`);
    await this.expectHeading('Редактирование книги');
  }

  async waitForRows() {
    await expect(this.rows.first()).toBeVisible();
  }

  row(title) {
    return this.rows.filter({ hasText: title });
  }

  async searchFor(query) {
    await this.search.fill(query);
    await this.searchButton.click();
    await expect(this.search).toHaveValue(query);
  }

  async nextPage() {
    await this.getByRoleLink('Дальше').click();
  }

  async previousPage() {
    await this.getByRoleLink('Назад').click();
  }

  getByRoleLink(name) {
    return this.panel.getByRole('link', { name, exact: true });
  }

  async fillBook(data) {
    if (data.title !== undefined) await this.titleInput.fill(data.title);
    if (data.authors !== undefined) {
      const authors = Array.isArray(data.authors) ? data.authors.join('\n') : String(data.authors);
      await this.authors.fill(authors);
    }
    if (data.publisher !== undefined) await this.publisher.selectOption({ label: data.publisher });
    if (data.price !== undefined) await this.price.fill(String(data.price));
    if (data.stock !== undefined) await this.stock.fill(String(data.stock));
    if (data.isbn !== undefined) await this.isbn.fill(data.isbn);
    if (data.year !== undefined) await this.year.fill(String(data.year));
    if (data.description !== undefined) await this.description.fill(data.description);
    if (data.preorder !== undefined) await this.preorder.setChecked(data.preorder);
    for (const genre of data.genres || []) {
      await this.page.getByRole('checkbox', { name: genre, exact: true }).setChecked(true);
    }
  }

  async submit() {
    await this.form.getByRole('button', { name: /Создать книгу|Сохранить изменения/ }).click();
  }

  fieldError(name) {
    return this.page.locator(`#admin-${name}-error`);
  }

  async expectFieldError(name, text) {
    await expect(this.fieldError(name)).toBeVisible();
    if (text) await expect(this.fieldError(name)).toContainText(text);
  }

  async deleteBook(title) {
    const row = this.row(title);
    await row.getByRole('button', { name: `Удалить книгу «${title}»` }).click();
    await expect(row.locator('.admin-confirm')).toBeVisible();
    await row.getByRole('button', { name: 'Подтвердить удаление' }).click();
  }

  async cancelDelete(title) {
    const row = this.row(title);
    await row.getByRole('button', { name: `Удалить книгу «${title}»` }).click();
    await expect(row.locator('.admin-confirm')).toBeVisible();
    await row.getByRole('button', { name: 'Отмена', exact: true }).click();
    await expect(row.locator('.admin-confirm')).toBeHidden();
  }
}
