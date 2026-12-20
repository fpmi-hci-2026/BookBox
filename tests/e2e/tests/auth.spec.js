import { test, expect } from '../support/fixtures.js';
import { AuthPage } from '../pages/auth.page.js';
import { AccountPage } from '../pages/account.page.js';
import { CartPage } from '../pages/cart.page.js';
import { uniqueEmail } from '../support/api-client.js';

test.describe('Аутентификация и разграничение доступа', () => {
  test('гость видит каталог и ссылку «Войти»', async ({ page }) => {
    const catalog = page.locator('#catalog');
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Каталог книг' })).toBeVisible();
    await expect(catalog).toBeVisible();
    await expect(page.locator('#account-link')).toHaveText('Войти');
    await expect(page.locator('#account-link')).toHaveAttribute('href', '#login');
  });

  for (const [route, title] of [['cart', 'Корзина'], ['orders', 'Мои заказы'], ['account', 'Аккаунт'], ['checkout', 'Оформление заказа']]) {
    test(`гость с прямым URL #${route} перенаправляется на вход`, async ({ page }) => {
      await page.goto(`/#${route}`);
      await expect(page.getByRole('heading', { level: 1, name: 'Вход' })).toBeVisible();
      await expect(page.getByText('Войдите, чтобы продолжить.')).toBeVisible();
      await expect(page).toHaveURL(/#login$/);
      await expect(page.getByRole('heading', { level: 1, name: title })).toHaveCount(0);
    });
  }

  test('вход из шапки открывает аккаунт, а не корзину', async ({ page, api }) => {
    const user = await api.registerBuyer();
    await page.goto('/');
    await page.locator('#account-link').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Вход' })).toBeVisible();
    const auth = new AuthPage(page);
    await auth.login(user.email, user.password);
    const account = new AccountPage(page);
    await account.expectHeading('Аккаунт');
    await expect(account.panel).toContainText(user.account.displayName);
    await expect(page.locator('#account-link')).toHaveText('Аккаунт');
  });

  test('регистрация создаёт аккаунт и открывает профиль', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openRegister();
    const email = uniqueEmail('register');
    await auth.register('Новый Покупатель', email, 'StrongPass123!');
    const account = new AccountPage(page);
    await account.expectHeading('Аккаунт');
    expect(await account.displayName()).toBe('Новый Покупатель');
    expect(await account.email()).toBe(email);
  });

  test('повторная регистрация показывает ошибку у поля email', async ({ page, api }) => {
    const user = await api.registerBuyer();
    const auth = new AuthPage(page);
    await auth.openRegister();
    await auth.register('Другой человек', user.email, 'StrongPass123!');
    await auth.expectFieldError('email', 'уже зарегистрирован');
    await expect(auth.fieldError('email')).toHaveAttribute('id', 'shop-email-error');
  });

  test('некорректный email отклоняется на клиенте', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openRegister();
    await auth.register('Покупатель', 'not-an-email', 'StrongPass123!');
    await auth.expectFieldError('email', 'Проверьте адрес электронной почты.');
  });

  test('короткий пароль отклоняется на клиенте', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openRegister();
    await auth.register('Покупатель', uniqueEmail('short'), '1234567');
    await auth.expectFieldError('password', 'Минимум 8 символов.');
  });

  test('пустая форма регистрации показывает три ошибки обязательных полей', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openRegister();
    await auth.registerButton.click();
    await auth.expectFieldError('displayName', 'Заполните поле «Имя».');
    await auth.expectFieldError('email', 'Заполните поле «Электронная почта».');
    await auth.expectFieldError('password', 'Заполните поле «Пароль».');
    await expect(auth.displayName).toHaveAttribute('aria-invalid', 'true');
  });

  test('вход с неверным паролем показывает общее сообщение об ошибке', async ({ page, api }) => {
    const user = await api.registerBuyer();
    const auth = new AuthPage(page);
    await auth.openLogin();
    await auth.login(user.email, 'WrongPassword123!');
    await auth.expectInlineError('Не удалось войти. Проверьте почту и пароль.');
    await expect(page.getByRole('heading', { level: 1, name: 'Вход' })).toBeVisible();
  });

  test('вход незарегистрированного пользователя не раскрывает существование аккаунта', async ({ page }) => {
    const auth = new AuthPage(page);
    await auth.openLogin();
    await auth.login(uniqueEmail('unknown'), 'WrongPassword123!');
    await auth.expectInlineError('Не удалось войти. Проверьте почту и пароль.');
  });

  test('выход возвращает гостя в каталог и сбрасывает навигацию', async ({ buyerPage }) => {
    const account = new AccountPage(buyerPage);
    await account.goto();
    await account.logout();
    await expect(buyerPage.locator('#account-link')).toHaveText('Войти');
    await expect(buyerPage.locator('#cart-link')).toHaveText('Корзина');
  });

  test('сессия сохраняется после перезагрузки страницы', async ({ buyerPage }) => {
    const account = new AccountPage(buyerPage);
    await account.goto();
    await buyerPage.reload();
    await account.expectHeading('Аккаунт');
    await expect(buyerPage.locator('#account-link')).toHaveText('Аккаунт');
  });

  test('авторизованный пользователь не остаётся на странице входа', async ({ buyerPage }) => {
    await buyerPage.goto('/#login');
    await expect(buyerPage.getByRole('heading', { level: 1, name: 'Аккаунт' })).toBeVisible();
  });

  test('после входа с защищённого маршрута возвращается исходная страница', async ({ page, api }) => {
    const user = await api.registerBuyer();
    await page.goto('/#cart');
    await expect(page.getByRole('heading', { level: 1, name: 'Вход' })).toBeVisible();
    const auth = new AuthPage(page);
    await auth.login(user.email, user.password);
    const cart = new CartPage(page);
    await cart.expectHeading('Корзина');
    await expect(page).toHaveURL(/#cart$/);
  });
});
