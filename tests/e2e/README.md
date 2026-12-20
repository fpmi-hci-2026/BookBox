# Автоматизированные тесты BookBox (ЛР № 9)

В этом каталоге находятся E2E/UI- и API-тесты BookBox на Playwright (JavaScript, ESM), нагрузочный k6 smoke и SQL-фикстуры. Модульные тесты бизнес-логики лежат в `BookBox-Web/test/`, серверные интеграционные — в `BookBox-Server/test/`.

## Стек

| Компонент | Версия / инструмент |
|---|---|
| Node.js | ≥ 22 (проверено на 24.10.0) |
| Playwright Test | 1.66.1 (`@playwright/test`), проекты Chromium, Firefox, Pixel 7 |
| Доступность | `@axe-core/playwright` 4.14.1 (WCAG 2.0/2.1 A/AA) |
| JSON-схемы | `ajv` 8.20.0 + `ajv-formats` 3.0.1 |
| БД для фикстур | `pg` 8.23.1, PostgreSQL 17 |
| Нагрузка | k6 0.54.0 (Docker-образ `grafana/k6:0.54.0`) |
| Покрытие модульных тестов | `c8` (в `BookBox-Web`, порог 60 %) |
| Приложение под тестом | `deploy/lab9/compose.yml`: web `:8081`, API `:3001`, БД `:5433` |

## Установка

Из корня репозитория `BookBox`:

```bash
npm ci
npx playwright install --with-deps chromium firefox
```

Для локального запуска полного стека нужен Docker Desktop. Если стек уже поднят вручную, тесты можно запускать с `E2E_SKIP_STACK=1`:

```bash
docker compose -f deploy/lab9/compose.yml up -d --build --wait
```

Playwright сам проверяет доступность `http://127.0.0.1:8081` и `http://127.0.0.1:3001/v1/books`, при необходимости поднимает compose и применяет SQL-фикстуры (`fixtures/catalog-seed.sql`, `fixtures/reset.sql`).

## Команды запуска

Все команды выполняются из корня `BookBox`.

| Команда | Что делает |
|---|---|
| `npm run test:e2e` | Полный прогон Playwright: 185 запусков / 115 определений (6 проектов, включая админ-CRUD), HTML/JUnit/JSON отчёты |
| `npm run test:e2e:ui` | Playwright UI Mode (интерактивный просмотр и отладка) |
| `npm run test:e2e:headed` | Видимый браузер Chromium, без `@visual` |
| `npm run test:e2e:chromium` | Только проект `chromium-desktop` (покупательские UI + API + a11y + visual, без `@admin`) |
| `npm run test:e2e:firefox` | Только проект `firefox-desktop` |
| `npm run test:e2e:mobile` | Только `mobile-chromium` (375×812, тег `@mobile`, без `@admin`) |
| `npm run test:e2e:admin` | Административные проекты `admin-chromium`, `admin-firefox`, `admin-mobile` (тег `@admin`) |
| `npm run test:e2e:api` | Только API-тесты (`@api`): 22 в `chromium-desktop` и 6 административных в `admin-chromium` |
| `npm run test:e2e:demo-failure` | Намеренно падающий тест `@demo-failure` (exit code 1, артефакты падения) |
| `npm run test:unit` | Модульные тесты `BookBox-Web` (15 тестов) |
| `npm run test:coverage` | Модульные тесты + покрытие `c8` с порогом 60 % |
| `npm run test:load` | k6 smoke через Docker (`LOAD_BASE_URL` по умолчанию `http://host.docker.internal:3001`) |
| `npm run test:lab9` | `test:coverage` + `test:e2e` |

Примеры точечного запуска без npm-скриптов:

```bash
# Один файл / один тест в headless-режиме
E2E_SKIP_STACK=1 npx playwright test --config=tests/e2e/playwright.config.js tests/e2e/tests/cart.spec.js
E2E_SKIP_STACK=1 npx playwright test --config=tests/e2e/playwright.config.js --project=chromium-desktop --grep "дефект D1"

# Только визуальная регрессия и обновление эталонов
npx playwright test --config=tests/e2e/playwright.config.js --grep "@visual"
npx playwright test --config=tests/e2e/playwright.config.js --grep "@visual" --update-snapshots

# Просмотр отчётов
npx playwright show-report tests/e2e/playwright-report
npx playwright show-trace tests/e2e/test-results/<...>/trace.zip
```

В PowerShell переменные задаются через `$env:E2E_SKIP_STACK='1'`.

## Архитектура

```text
tests/
├── e2e/
│   ├── playwright.config.js     # 6 проектов (3 базовых + 3 админ-проекта с dependencies), репортеры, retries, артефакты
│   ├── global-setup.js          # подъём compose, ожидание health, seed/reset SQL
│   ├── global-teardown.js       # reset.sql и остановка стека в CI (кроме E2E_KEEP_STACK=1)
│   ├── pages/                   # Page Object Model: BasePage, CatalogPage, BookPage,
│   │                            #   AuthPage, AccountPage, CartPage, CheckoutPage, OrdersPage, AdminPage
│   ├── support/
│   │   ├── env.js               # загрузка .env рядом с конфигом, URL и БД
│   │   ├── fixtures.js          # test.extend: api, buyer, buyerPage, admin, adminPage (сессии в sessionStorage)
│   │   ├── api-client.js        # обёртка над Playwright request API (включая /admin/books) + uniqueEmail/sessionFor
│   │   └── schemas.js           # JSON-схемы Ajv для ответов API (bookDetail, booksPage, problem и др.)
│   ├── fixtures/
│   │   ├── catalog-seed.sql     # 15 тестовых книг (idempotent)
│   │   ├── reset.sql            # восстановление остатков, снятие архивирования, удаление тестовых книг и e2e-аккаунтов
│   │   └── test-data.js         # id/названия книг, catalogSize=20, delivery
│   ├── tests/
│   │   ├── catalog.spec.js      # 20 тестов: поиск, фильтры, сортировки, пагинация, состояния
│   │   ├── auth.spec.js         # 17 тестов: регистрация, вход, выход, guard, сессия, D2
│   │   ├── cart.spec.js         # 11 тестов: CRUD корзины, границы остатка, изоляция
│   │   ├── checkout.spec.js     # 10 тестов: валидация, сводка, заказ, история, чужие заказы
│   │   ├── responsive.spec.js   # 6 тестов: 375×812 и 1440×900 (@mobile)
│   │   ├── accessibility.spec.js# 8 тестов: 7 axe WCAG A/AA (включая админ-список и форму книги) + skip-link (@a11y, @mobile, @admin)
│   │   ├── visual.spec.js       # 4 теста: toHaveScreenshot (@visual, @mobile)
│   │   ├── admin.spec.js        # 11 тестов: доступ, поиск/пагинация, CRUD книг администратора, валидация, удаление (@admin, @mobile)
│   │   ├── api.spec.js          # 28 тестов: контракт REST API, схемы, D1/D3, CRUD администратора (@api, @admin)
│   │   └── demo-failure.spec.js # 1 намеренно падающий тест (@demo-failure)
│   └── __screenshots__/         # 4 визуальных эталона PNG
├── load/
│   └── books-smoke.js           # k6 constant-arrival-rate smoke для GET /v1/books
```

### Принципы

- **Page Object Model.** Классы страниц содержат только локаторы и действия/чтение состояния; `expect` остаётся в тестах. Локаторы семантические (`getByRole`, `getByLabel`, `#id` из разметки приложения).
- **Без фиксированных ожиданий.** Никаких `sleep`/`waitForTimeout`: только web-first assertions Playwright и ожидание `#results-body[aria-busy="false"]`.
- **Изоляция.** Каждый тест создаёт собственного покупателя с уникальным email `e2e-<random>@example.test`; корзина и заказы изолированы, данные готовятся через API (гибридный подход). `fullyParallel: true`.
- **Авторизация.** Сессия кладётся в `sessionStorage` (`bookbox-session`) через `context.addInitScript` с guard-флагом `e2e-session-seeded` в `localStorage`; фикстура `buyerPage` переиспользует сессию без повторного входа через UI.
- **Проекты.**
  - `chromium-desktop` (1440×900) — покупательские UI-, API-, a11y- и visual-тесты; исключены `@mobile`, `@admin` (и `@demo-failure`, если не включён `INCLUDE_DEMO_FAILURE=1`).
  - `firefox-desktop` (1440×900) — UI-тесты, кроме `@mobile`, `@admin`, `@visual`, `@api`, `@a11y` (и `@demo-failure`).
  - `mobile-chromium` (Pixel 7, 375×812) — только тег `@mobile` без `@admin`.
  - `admin-chromium` (1440×900) — `@admin` без `@mobile` из `admin.spec.js` (10) и 6 административных API-тестов; `dependencies` на три базовых проекта.
  - `admin-firefox` (1440×900) — `@admin` без `@mobile` из `admin.spec.js` (10); зависит от базовых проектов.
  - `admin-mobile` (Pixel 7, 375×812) — мобильный админ-сценарий `@mobile @admin` (1); зависит от базовых проектов.
  - При явном `--project=...` зависимости отключаются, чтобы точечный запуск не тянул остальные проекты.
- **Повторы и артефакты.** Локально `retries: 0`; при `CI=true` — `retries: 2`, `workers: 2`, `forbidOnly`, `trace: retain-on-failure`, `screenshot: only-on-failure`, `video: retain-on-failure`. Репортеры: `list`, `html` (`playwright-report/`), `junit` (`test-results/junit.xml`), `json` (`test-results/results.json`).
- **Визуальные эталоны** сохраняются в `tests/e2e/__screenshots__/{arg}{ext}` (`snapshotPathTemplate`), опции: `animations: 'disabled'`, `caret: 'hide'`, `maxDiffPixelRatio: 0.03`, `threshold: 0.25`, ожидание `document.fonts.ready`.

## Переменные окружения

Файл `.env` читается из `tests/e2e/.env` (пример — `tests/e2e/.env.example`); переменные окружения имеют приоритет.

| Переменная | Значение по умолчанию | Назначение |
|---|---|---|
| `BASE_URL` | `http://127.0.0.1:8081` | Адрес веб-приложения |
| `API_URL` | `http://127.0.0.1:3001/v1` | Базовый URL REST API |
| `E2E_DATABASE_URL` | `postgresql://bookbox:local-bookbox@127.0.0.1:5433/bookbox` | БД для seed/reset и роли без buyer |
| `LOAD_BASE_URL` | `http://127.0.0.1:3001` (локально через Docker: `http://host.docker.internal:3001`) | База для k6 |
| `LOAD_RATE` | `5` | Итераций/с в k6 |
| `LOAD_DURATION` | `15s` | Длительность k6 |
| `LOAD_SUMMARY_PATH` | `tests/load/k6-summary.json` | Путь сводки k6 |
| `E2E_SKIP_STACK` | `0` | `1` — не поднимать стек из `global-setup` |
| `E2E_SKIP_DB_SETUP` | `0` | `1` — не выполнять seed/reset SQL |
| `E2E_KEEP_STACK` | `0` | `1` — не гасить стек в `global-teardown` при `CI=true` (нужно workflow для сбора логов) |
| `INCLUDE_DEMO_FAILURE` | `0` | `1` — включить `@demo-failure` в `chromium-desktop` (используется `npm run test:e2e:demo-failure`) |
| `CI` | — | `true`/`1` — включает retries, workers=2, forbidOnly и остановку стека в teardown |
| `K6_IMAGE` | `grafana/k6:0.54.0` | Docker-образ k6 для `run-k6.mjs` |

> Не используйте префикс `K6_` для пользовательских переменных: k6 автоматически интерпретирует `K6_*` как свои опции (например, `K6_DURATION` ломает `scenarios`).

## Данные и дефекты

- После seed в каталоге **20 книг**: 5 базовых («Мастер и Маргарита» 24.90/st12, «Дюна» 47.50/st0, «1984» 21.50/st8, «Гордость и предубеждение» 32.00/st5, «Мёртвые души» 30.00/st1) и 15 тестовых («Тестовая книга 06»–«20», цены 31–45, stock 1000, жанр «Тестовая Проза»).
- `reset.sql` восстанавливает остатки и снятие архивирования книг 01–20, удаляет созданные тестами книги и пользователей `e2e-%@example.test` с их корзинами и заказами.
- Регрессионные тесты дефектов: `api.spec.js` → «дефект D1» (409 `insufficient_stock`), `auth.spec.js` → «вход из шапки открывает аккаунт, а не корзину» (D2), `api.spec.js` → «повторный DELETE позиции корзины идемпотентен (дефект D3)», `accessibility.spec.js` → «административный список книг не содержит нарушений WCAG A/AA» (D4: `label-content-name-mismatch` у `#admin-link`, до фикса — `pre-fix-d4-run.txt`, после — `post-fix-d4-run.txt`). Подробно — в [docs/lab9/defects.md](../../docs/lab9/defects.md).

## Как читать отчёт

- `tests/e2e/playwright-report/index.html` — HTML-отчёт: список проектов, шаги, вложения, фильтры по failed/flaky/skipped.
- `tests/e2e/test-results/junit.xml` — JUnit XML для CI.
- `tests/e2e/test-results/results.json` — JSON со статистикой (`stats.expected/unexpected/flaky/skipped`, `duration`).
- При падении рядом с тестом появляются `test-failed-*.png`, `video.webm`, `trace.zip` и `error-context.md`; trace открывается `npx playwright show-trace`.

## CI

- `.github/workflows/lab9.yml` (`Lab 9 CI`): `quality` (CodeQL + `node --check`), `unit` (покрытие `BookBox-Web`), `e2e` (Playwright на поднятом compose-стеке), `load` (k6). Артефакты: `lab9-unit-coverage`, `lab9-playwright-report`, `lab9-playwright-results`, `lab9-k6-summary`.
- `.github/workflows/lab9-demo-failure.yml` (`Lab 9 failed-run demo`): ручной запуск намеренно падающего теста; job завершается красным, но публикует `lab9-demo-playwright-report` и `lab9-demo-failure-artifacts` (JUnit, JSON, trace, скриншот, видео).

Подробности, метрики и ссылки на прогоны — в [отчёте ЛР № 9](../../docs/lab9.md) и [README репозитория](../../README.md).
