import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(here, 'test-results');
const reportDir = path.join(here, 'playwright-report');
const adminSpec = /admin\.spec\.js$/;
const adminOrApiSpec = /(?:admin|api)\.spec\.js$/;
const baseProjects = ['chromium-desktop', 'firefox-desktop', 'mobile-chromium'];
// При полном прогоне административные проекты ждут завершения базовых, чтобы создаваемые
// ими книги не влияли на подсчёт каталога. При явном выборе проекта через --project
// зависимости отключаются, чтобы точечный запуск не тянул остальные наборы.
const explicitProjects = process.argv.some((arg) => arg === '--project' || arg.startsWith('--project='));
const adminDependencies = explicitProjects ? [] : baseProjects;

export default defineConfig({
  testDir: path.join(here, 'tests'),
  outputDir,
  snapshotPathTemplate: path.join(here, '__screenshots__', '{arg}{ext}'),
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: reportDir, open: 'never' }],
    ['junit', { outputFile: path.join(outputDir, 'junit.xml') }],
    ['json', { outputFile: path.join(outputDir, 'results.json') }],
  ],
  globalSetup: path.join(here, 'global-setup.js'),
  globalTeardown: path.join(here, 'global-teardown.js'),
  use: {
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:8081',
    locale: 'ru-RU',
    timezoneId: 'Europe/Minsk',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },
  projects: [
    // Базовые проекты не изменяют каталог. Административные тесты вынесены в отдельные
    // проекты-зависимости, чтобы создаваемые ими книги не влияли на подсчёт каталога.
    {
      name: 'chromium-desktop',
      testIgnore: adminSpec,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
      grepInvert: process.env.INCLUDE_DEMO_FAILURE === '1'
        ? /@mobile|@admin/
        : /@mobile|@admin|@demo-failure/,
    },
    {
      name: 'firefox-desktop',
      testIgnore: adminSpec,
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
      grepInvert: process.env.INCLUDE_DEMO_FAILURE === '1'
        ? /@mobile|@admin|@visual|@api|@a11y/
        : /@mobile|@admin|@visual|@api|@a11y|@demo-failure/,
    },
    {
      name: 'mobile-chromium',
      testIgnore: adminSpec,
      use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } },
      grep: /@mobile/,
    },
    {
      name: 'admin-chromium',
      testMatch: adminOrApiSpec,
      dependencies: adminDependencies,
      grep: /@admin/,
      grepInvert: /@mobile/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'admin-firefox',
      testMatch: adminSpec,
      dependencies: adminDependencies,
      grep: /@admin/,
      grepInvert: /@mobile/,
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'admin-mobile',
      testMatch: adminSpec,
      dependencies: adminDependencies,
      grep: /@mobile/,
      use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } },
    },
  ],
});
