import { test as base, expect } from '@playwright/test';
import { Pool } from 'pg';
import { BookBoxApi, sessionFor } from './api-client.js';
import { databaseURL } from './env.js';

const sessionKey = 'bookbox-session';
const guardKey = 'e2e-session-seeded';

export async function installSession(context, session) {
  await context.addInitScript(({ key, value, guard, expiresAt, accessToken }) => {
    if (localStorage.getItem(guard)) return;
    sessionStorage.setItem(key, JSON.stringify({ accessToken, account: value, expiresAt }));
    localStorage.setItem(guard, '1');
  }, {
    key: sessionKey,
    guard: guardKey,
    value: session.account,
    expiresAt: session.expiresAt,
    accessToken: session.accessToken,
  });
}

export async function openSessionPage(browser, user, baseURL) {
  const context = await browser.newContext(baseURL ? { baseURL } : undefined);
  await installSession(context, sessionFor(user));
  const page = await context.newPage();
  return { context, page };
}

export const test = base.extend({
  api: async ({ request }, use) => {
    await use(new BookBoxApi(request));
  },

  db: async ({}, use) => {
    const pool = new Pool({ connectionString: databaseURL });
    try {
      await use(pool);
    } finally {
      await pool.end();
    }
  },

  buyer: async ({ api, context }, use) => {
    const user = await api.registerBuyer();
    await installSession(context, sessionFor(user));
    await use(user);
  },

  buyerPage: async ({ context, buyer }, use) => {
    const page = await context.newPage();
    await use(page);
    await page.close();
  },

  admin: async ({ api, db, context }, use) => {
    const user = await api.registerBuyer({ prefix: 'admin' });
    await db.query("INSERT INTO account_roles (account_id, role_code) VALUES ($1, 'admin')", [user.account.id]);
    const login = await api.login(user.email, user.password);
    if (login.status !== 200) throw new Error(`Admin login failed: ${login.status}`);
    const adminUser = { ...user, accessToken: login.body.accessToken, account: login.body.account };
    await installSession(context, sessionFor(adminUser));
    await use(adminUser);
  },

  adminPage: async ({ context, admin }, use) => {
    const page = await context.newPage();
    await use(page);
    await page.close();
  },
});

export { expect };
