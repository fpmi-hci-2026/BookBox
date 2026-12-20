import { expect } from '@playwright/test';
import { apiURL } from './env.js';
import { delivery as defaultDelivery } from '../fixtures/test-data.js';

let sequence = 0;

export function uniqueEmail(prefix = 'buyer') {
  sequence += 1;
  return `e2e-${prefix}-${Date.now()}-${process.pid}-${sequence}@example.test`;
}

export function sessionFor(user) {
  return {
    accessToken: user.accessToken,
    account: user.account,
    expiresAt: Date.now() + (user.expiresIn || 3600) * 1000,
  };
}

export class BookBoxApi {
  constructor(request) {
    this.request = request;
  }

  async send(method, path, { token, data, headers = {}, rawBody } = {}) {
    const requestHeaders = { Accept: 'application/json, application/problem+json', ...headers };
    if (token) requestHeaders.Authorization = `Bearer ${token}`;
    const response = await this.request.fetch(`${apiURL}${path}`, {
      method,
      headers: requestHeaders,
      data: rawBody !== undefined ? rawBody : data,
    });
    let body = null;
    if (response.status() !== 204) {
      const text = await response.text();
      body = text ? JSON.parse(text) : null;
    }
    return { response, status: response.status(), headers: response.headers(), body };
  }

  async register(overrides = {}) {
    const payload = {
      email: uniqueEmail(overrides.prefix || 'buyer'),
      password: 'E2ePassword123!',
      displayName: 'E2E Покупатель',
      ...overrides,
    };
    delete payload.prefix;
    const result = await this.send('POST', '/auth/register', { data: payload });
    return { ...result, payload };
  }

  async registerBuyer(overrides = {}) {
    const result = await this.register(overrides);
    expect(result.status, JSON.stringify(result.body)).toBe(201);
    return {
      ...result.body,
      email: result.payload.email.toLowerCase(),
      password: result.payload.password,
    };
  }

  login(email, password) {
    return this.send('POST', '/auth/login', { data: { email, password } });
  }

  me(token) {
    return this.send('GET', '/me', { token });
  }

  books(params = {}) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) search.set(key, String(value));
    }
    const query = search.size ? `?${search}` : '';
    return this.send('GET', `/books${query}`);
  }

  book(bookId) {
    return this.send('GET', `/books/${bookId}`);
  }

  genres() {
    return this.send('GET', '/genres');
  }

  cart(token) {
    return this.send('GET', '/me/cart', { token });
  }

  setCartItem(token, bookId, quantity) {
    return this.send('PUT', `/me/cart/items/${bookId}`, { token, data: { quantity } });
  }

  removeCartItem(token, bookId) {
    return this.send('DELETE', `/me/cart/items/${bookId}`, { token });
  }

  clearCart(token) {
    return this.send('DELETE', '/me/cart', { token });
  }

  createOrder(token, { delivery = {}, giftWrap = false } = {}) {
    return this.send('POST', '/me/orders', {
      token,
      data: { delivery: { ...defaultDelivery, ...delivery }, giftWrap },
    });
  }

  orders(token, query = '') {
    return this.send('GET', `/me/orders${query}`, { token });
  }

  order(token, orderId) {
    return this.send('GET', `/me/orders/${orderId}`, { token });
  }

  adminBooks(token, params = {}) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) search.set(key, String(value));
    }
    const query = search.size ? `?${search}` : '';
    return this.send('GET', `/admin/books${query}`, { token });
  }

  adminBook(token, bookId) {
    return this.send('GET', `/admin/books/${bookId}`, { token });
  }

  createBook(token, data) {
    return this.send('POST', '/admin/books', { token, data });
  }

  updateBook(token, bookId, data) {
    return this.send('PUT', `/admin/books/${bookId}`, { token, data });
  }

  deleteBook(token, bookId) {
    return this.send('DELETE', `/admin/books/${bookId}`, { token });
  }
}
