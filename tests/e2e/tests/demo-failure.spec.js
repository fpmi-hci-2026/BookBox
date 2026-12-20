import { test, expect } from '../support/fixtures.js';

// Намеренно падающий тест для демонстрации «красного» прогона CI.
// По умолчанию исключён из обычных запусков (grepInvert в playwright.config.js).
// Запуск: npm run test:e2e:demo-failure или INCLUDE_DEMO_FAILURE=1 playwright test ...
test('@demo-failure демонстрация падения: несуществующий текст счётчика каталога', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#book-count')).toHaveText('Этот текст никогда не появится в каталоге BookBox');
});
