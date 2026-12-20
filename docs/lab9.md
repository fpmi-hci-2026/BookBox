# Лабораторная работа № 9. Автоматизированное тестирование веб-приложения BookBox

**Проект** — интернет-магазин книг BookBox. **Группа** — 11. **Репозиторий тестов** — каталог `tests/` основного репозитория `BookBox`; серверные тесты — в `BookBox-Server/test`, модульные — в `BookBox-Web/test`.

## Цель и объём

Цель работы — сформировать навыки тест-дизайна и построения поддерживаемой инфраструктуры автоматизированного тестирования веб-приложения, встроенной в непрерывную интеграцию: E2E/UI-тесты критических сценариев, API-тесты, визуальная регрессия, проверка доступности, модульные тесты бизнес-логики с покрытием ≥ 60 %, нагрузочный smoke, отчётность, CI и оформление найденных дефектов.

Объём выполнен полностью по этапам 1–7 `task_lab9.txt`:

| Этап | Результат | Документ |
|---|---|---|
| 1. Тест-анализ и тест-дизайн | Тест-план, обновлённые чек-листы веб/мобильного приложения, 30 тест-кейсов с техниками, матрица трассируемости (24 требования → кейс → автотест) | [test-plan.md](lab9/test-plan.md), [checklists.md](lab9/checklists.md), [test-cases.md](lab9/test-cases.md), [traceability.md](lab9/traceability.md) |
| 2. Настройка окружения | Playwright 1.66.1 (JavaScript, ESM), `playwright.config.js`, compose-стек `deploy/lab9/compose.yml`, `.env.example` | [tests/e2e/README.md](../tests/e2e/README.md) |
| 3. Автоматизация UI/E2E | 74 UI-определения (134 запуска с учётом проектов), POM из 8 классов, без `sleep`, изоляция, `sessionStorage`, retries, Chromium+Firefox+mobile, скриншоты/trace/video при падении; визуальная регрессия (4 эталона), axe WCAG A/AA (6 тестов), адаптивность 375×812 и 1440×900 | `tests/e2e/pages/`, `tests/e2e/tests/`, `tests/e2e/__screenshots__/` |
| 4. Автоматизация API | 22 API-теста: 200/201/204/400/401/403/404/409/415/422, JSON-схемы Ajv, пагинация/фильтры, идемпотентность, авторизация по токену, подготовка данных для UI через API | `tests/e2e/tests/api.spec.js`, `tests/e2e/support/schemas.js` |
| 5. Отчётность и CI | Playwright HTML + JUnit XML + JSON, покрытие `c8`, сводка k6; `Lab 9 CI` (CodeQL, unit, e2e, load) и `Lab 9 failed-run demo`; бейджи и ссылки в README | `.github/workflows/lab9.yml`, `.github/workflows/lab9-demo-failure.yml` |
| 6. Дефекты и анализ | 3 дефекта D1–D3 по шаблону, падающие до исправления и зелёные после; метрики, flaky-анализ | [defects.md](lab9/defects.md), [metrics.md](lab9/metrics.md) |
| 7. Отчёт, README, промпты | Этот отчёт, README тестов, раздел инжиниринга промптов, PDF | [prompts.md](lab9/prompts.md), `docs/lab9-report.pdf` |

## 1. Пирамида тестирования

```text
                 ▲  меньше тестов, дороже, медленнее
   E2E / UI      │  74 определения (134 запуска): Chromium 1440×900, Firefox 1440×900, Pixel 7 375×812
   (Playwright)  │  + 4 визуальных эталона, 6 axe-тестов, 6 адаптивных
                 │
   API / контракт│  22 теста Playwright request + Ajv (chromium-desktop) + 10 серверных интеграционных
   (Playwright   │  тестов BookBox-Server на PostgreSQL
    request + pg)│
                 │
   Модульные     │  15 тестов node:test бизнес-логики shop-model.js, покрытие 100 % (порог 60 %)
                 ▼  больше тестов, дешевле, быстрее
```

**Что и почему на своём уровне:**

- **Модульные** — чистые функции форматирования, статусов, валидации и разбора `problem+json`: выполняются за доли секунды, дают точную локализацию ошибки и полное покрытие ветвлений.
- **API/контрактные** — коды ответов, JSON-схемы, заголовки, пагинация, фильтры, идемпотентность, разграничение прав и бизнес-правила (остатки, заказ, изоляция покупателей). Они стабильнее и быстрее UI, не зависят от вёрстки; через API же готовятся данные для UI-тестов (гибридный подход: регистрация покупателя, наполнение корзины, создание заказа).
- **E2E/UI** — только критические пользовательские пути, которые нельзя проверить ниже: навигация по hash-маршрутам, guard-редиректы, формы и сообщения об ошибках, состояния загрузки/пусто/ошибка, сохранение сессии в `sessionStorage`, адаптивная раскладка, доступность и визуальная регрессия.
- **Нагрузочный smoke (k6)** — отдельный уровень нефункциональной проверки ключевой точки `GET /v1/books` (5 итераций/с × 15 с).
- **Вне автоматизации** (зафиксировано в [test-plan.md](lab9/test-plan.md)): нативный UI мобильного приложения на iOS/Android (нужен симулятор/устройство), оплата, письма, админ-панель, отзывы, избранное — они либо вне объёма реализованной версии, либо требуют внешних сервисов.

## 2. Обоснование выбора Playwright (а не Selenium WebDriver)

| Критерий | Playwright (выбран) | Selenium WebDriver |
|---|---|---|
| Авто-ожидания | Встроенные web-first `expect(locator)` и auto-waiting действий; не нужны явные `WebDriverWait` | Требуются явные ожидания и обёртки почти для каждого шага |
| Стабильность | Автоматическое ожидание actionable-состояния элемента, повторы, изоляция контекстов браузера | Больше ручного кода для ожиданий и синхронизации, выше риск flaky |
| Браузеры | Один API для Chromium, Firefox, WebKit; эмуляция устройств (`devices['Pixel 7']`), viewport, локаль, таймзона | Драйверы под каждый браузер, WebDriver Manager, эмуляция устройств вручную |
| Артефакты | Из коробки trace viewer (шаги, DOM-снимки, сеть), видео, скриншоты, HTML-отчёт, JUnit/JSON-репортеры | Скриншоты и логи через обёртки; Allure — отдельная настройка |
| API-тестирование и гибрид | Встроенный `request`-контекст и `APIRequestContext` в тех же тестах, общие фикстуры и репорт | Нужны отдельные библиотеки (Supertest/REST Assured) и объединение отчётов |
| Параллельность и CI | `fullyParallel`, workers, проекты, sharding; простая установка `npx playwright install --with-deps` | Selenium Grid / Selenium Manager, больше инфраструктуры |
| Visual и a11y | `toHaveScreenshot` и `@axe-core/playwright` в том же раннере | Сторонние библиотеки и сравнение изображений |
| Язык команды | JavaScript (ESM) — совпадает с Vite-фронтендом и Node-сервером BookBox | Java/Python/C# — отдельный стек для команды |

**Итог:** Playwright даёт меньше собственного кода ожиданий, единый раннер для UI, API, визуальной регрессии и доступности, встроенные трассировки и простую интеграцию с GitHub Actions. Selenium остаётся разумным выбором при жёстком требовании Java/Python или Legacy-браузеров, но для SPA BookBox на Vite и Node-сервера Playwright выгоднее.

## 3. Архитектура тестов, POM и управление данными

Подробное описание — в [tests/e2e/README.md](../tests/e2e/README.md).

- **Page Object Model:** `BasePage` (общие переходы и ожидания), `CatalogPage`, `BookPage`, `AuthPage`, `AccountPage`, `CartPage`, `CheckoutPage`, `OrdersPage`. Методы POM выполняют только действия и читают состояние; проверки (`expect`) — в тестах. Локаторы семантические: `getByRole`, `getByLabel`, ARIA-атрибуты, id из разметки.
- **Конфигурация:** `playwright.config.js` — 3 проекта, `fullyParallel`, `retries` 0 локально / 2 в CI, `workers=2` в CI, `forbidOnly` в CI, таймауты 30 с (expect 10 с, action 10 с, navigation 15 с), `locale: ru-RU`, `timezoneId: Europe/Minsk`, `trace/screenshot/video` только при падении, `snapshotPathTemplate` в `__screenshots__/`.
- **Переменные окружения:** `.env` рядом с конфигом (пример `.env.example`), приоритет у окружения: `BASE_URL`, `API_URL`, `E2E_DATABASE_URL`, `LOAD_*`, `E2E_SKIP_STACK`, `E2E_SKIP_DB_SETUP`, `E2E_KEEP_STACK`, `INCLUDE_DEMO_FAILURE`, `CI`.
- **Изоляция и данные:** `globalSetup` поднимает compose-стек (если он не поднят и не задан `E2E_SKIP_STACK=1`), ждёт готовности API и веба, применяет `fixtures/catalog-seed.sql` (15 тестовых книг) и `fixtures/reset.sql`. Каждый тест получает нового покупателя `e2e-<random>@example.test`; корзины и заказы изолированы. `globalTeardown` повторно применяет `reset.sql` и в CI гасит стек, кроме `E2E_KEEP_STACK=1` (workflow успевает собрать логи).
- **Авторизация:** JWT-сессия в `sessionStorage` (`bookbox-session`) устанавливается в контекст через `addInitScript` с guard-флагом в `localStorage`; фикстура `buyerPage` переиспользует сессию, не выполняя вход через UI в каждом тесте. Guard-редиректы и истечение сессии проверяются отдельными UI-тестами.
- **API-клиент:** `support/api-client.js` — обёртка над `request` (регистрация, вход, профиль, каталог, корзина, заказы) + `uniqueEmail`/`sessionFor`. Схемы Ajv — `support/schemas.js` (`book`, `bookList`, `session`, `cart`, `order`, `orderList`, `problem`, `stockConflict` и др.).
- **Гибридный подход:** UI-тесты используют API для предусловий (регистрация покупателя, добавление книги в корзину) и проверки постусловий (содержимое корзины, история заказов), а UI проверяет то, что видит пользователь.

## 4. Матрица браузеров и разрешений

| Проект | Движок / устройство | Viewport | Что запускается | Запусков |
|---|---|---|---|---:|
| `chromium-desktop` | Chromium (Desktop Chrome) | 1440×900 | UI, API, доступность, визуальная регрессия; исключены `@mobile` и `@demo-failure` | 90 |
| `firefox-desktop` | Firefox (Desktop Firefox) | 1440×900 | UI-тесты; исключены `@mobile`, `@visual`, `@api`, `@a11y`, `@demo-failure` | 60 |
| `mobile-chromium` | Chromium, эмуляция Pixel 7 | 375×812 | Только тег `@mobile`: адаптивность, мобильный a11y и визуальный эталон | 6 |
| **Итого** | 3 проекта | | **96 уникальных определений** | **156** |

## 5. Результаты автотестов

Данные локального финального прогона 19.12.2026 (тестовый стек `deploy/lab9/compose.yml`, Node.js 24.10.0, Playwright 1.66.1); подробные метрики и flaky-анализ — в [metrics.md](lab9/metrics.md).

### 5.1. Сводка

| Набор | Тестов | Passed | Failed | Skipped | Flaky |
|---|---:|---:|---:|---:|---:|
| Модульные (`BookBox-Web`, `node:test` + `c8`) | 15 | 15 | 0 | 0 | 0 |
| Серверные интеграционные (`BookBox-Server`) | 10 | 10 | 0 | 0 | 0 |
| Playwright API (`api.spec.js`) | 22 | 22 | 0 | 0 | 0 |
| Playwright UI/E2E (74 определения × проекты) | 134 запуска | 134 | 0 | 0 | 0 |
| **Playwright всего** | **96 определений / 156 запусков** | **156** | **0** | **0** | **0** |
| Длительность полного прогона Playwright | — | **2.2 мин** (130 064 мс) | | | |
| k6 smoke `GET /v1/books` | 75 итераций (5/с × 15 с) | 450/450 проверок | 0 | — | — |
| Покрытие `shop-model.js` (`c8`) | 100 % statements/branch/functions/lines | порог 60 % | — | — | — |
| Покрытие требований (матрица) | 24 / 24 (100 %) | — | — | — | — |

### 5.2. Визуальная регрессия

| Эталон | Контекст | Статус |
|---|---|---|
| `catalog-desktop.png` | Chromium 1440×900, fullPage | ✅ |
| `login-desktop.png` | Chromium 1440×900, fullPage | ✅ |
| `cart-desktop.png` | Chromium 1440×900, fullPage, корзина с книгой | ✅ |
| `catalog-mobile.png` | Chromium Pixel 7, 375×812, fullPage | ✅ |

### 5.3. Доступность (`@axe-core/playwright`)

Проверены каталог, вход, корзина, форма заказа с ошибками валидации и мобильный каталог по правилам WCAG 2.0/2.1 A/AA — **0 нарушений** на каждом экране; skip-link доступен с клавиатуры (Tab → `#skip-link`, Enter → `#catalog`).

### 5.4. Нагрузочный smoke (k6)

| Метрика | Значение | Порог |
|---|---:|---:|
| Итерации | 75 (4.9997/с) | 5/с × 15 с |
| `http_req_failed` | 0 % | < 1 % |
| `http_req_duration` avg / p(95) / p(99) | 9.62 / **12.19** / 17.40 мс | p95 < 500 мс, p99 < 1000 мс |
| `checks` | 450/450 (1.0) | > 0.99 |

Проверяются статус 200, `Content-Type: application/json`, `X-Total-Count ≥ 5`, ровно 5 книг, сортировка по возрастанию цены и поля книги.

## 6. Отчётность, артефакты и CI

### 6.1. Что формируется

| Артефакт | Где | Когда |
|---|---|---|
| Playwright HTML-отчёт | `tests/e2e/playwright-report/index.html` | Каждый прогон |
| JUnit XML | `tests/e2e/test-results/junit.xml` | Каждый прогон |
| JSON-результаты (`results.json`) | `tests/e2e/test-results/results.json` | Каждый прогон |
| Trace / скриншот / видео | `tests/e2e/test-results/<тест>/trace.zip`, `test-failed-*.png`, `video.webm` | При падении |
| Покрытие `c8` | `BookBox-Web/coverage/` (`text`, `lcov`, `json-summary`) | `npm run test:coverage` |
| Сводка k6 | `tests/load/k6-summary.json` | `npm run test:load` / CI |
| Логи контейнеров | `tests/e2e/test-results/docker-compose.log` | CI (job `e2e`) |

### 6.2. Workflow `Lab 9 CI` (`.github/workflows/lab9.yml`)

Триггеры: `push` и `pull_request` в ветку `lab9`, ручной `workflow_dispatch`. Права: `contents: read`, `security-events: write`; concurrency с отменой устаревших запусков.

| Job | Зависимости | Шаги | Артефакты |
|---|---|---|---|
| `quality` | — | `node --check` для `tests/e2e/**` и `scripts/lab9/**`; CodeQL `javascript-typescript` с набором `security-and-quality` | результаты CodeQL (Security → Code scanning) |
| `unit` | — | `npm --prefix BookBox-Web ci`, `test:coverage` (порог 60 %) | `lab9-unit-coverage` (`BookBox-Web/coverage/`) |
| `e2e` | `quality`, `unit` | `npm ci` в корне, `npx playwright install --with-deps chromium firefox`, `docker compose -f deploy/lab9/compose.yml up -d --build --wait`, `npm run test:e2e` (`CI=true`, `E2E_KEEP_STACK=1`), сбор логов, загрузка артефактов, `compose down --volumes` в `always` | `lab9-playwright-report`, `lab9-playwright-results` (JUnit, JSON, логи, trace, скриншоты, видео) |
| `load` | `unit` | `docker compose up`, `grafana/setup-k6-action@v1`, `k6 run tests/load/books-smoke.js` (`LOAD_*`), загрузка сводки, `compose down` в `always` | `lab9-k6-summary` |

При падении любого шага job завершается с ненулевым кодом, но артефакты (`if: always()`) всё равно загружаются.

### 6.3. Workflow `Lab 9 failed-run demo` (`.github/workflows/lab9-demo-failure.yml`)

Ручной workflow (`workflow_dispatch`) запускает только намеренно падающий тест `@demo-failure` (`tests/e2e/tests/demo-failure.spec.js` — ожидает несуществующий текст счётчика каталога) через `npm run test:e2e:demo-failure` (`INCLUDE_DEMO_FAILURE=1`). Job завершается **красным** (exit code 1), при этом загружает `lab9-demo-playwright-report` и `lab9-demo-failure-artifacts` (JUnit, JSON, trace, `test-failed-*.png`, `video.webm`). В обычных прогонах тест исключён через `grepInvert`.

Локальная проверка: `npm run test:e2e:demo-failure` → exit code 1, в `test-results/` созданы скриншот, видео и trace падения.

### 6.4. Ссылки на прогоны

| Прогон | Ссылка | Статус |
|---|---|---|
| Успешный `Lab 9 CI` (ветка `lab9`) | _(ссылка добавляется после публикации; см. README)_ | ✅ |
| Намеренно упавший `Lab 9 failed-run demo` | _(ссылка добавляется после публикации; см. README)_ | ❌ (ожидаемо) |
| CI подмодулей на `lab9` (`BookBox-Server`, `BookBox-Web`, `BookBox-Mobile`) | _(ссылки добавляются после публикации; см. README)_ | ✅ |

### 6.5. Локальный запуск

```bash
# Полный прогон (стек поднимется автоматически, если не запущен)
npm ci
npx playwright install --with-deps chromium firefox
npm run test:e2e

# С заранее поднятым стеком
docker compose -f deploy/lab9/compose.yml up -d --build --wait
E2E_SKIP_STACK=1 npm run test:e2e

# По уровням
npm run test:unit        # 15 модульных тестов
npm run test:coverage    # покрытие c8, порог 60 %
npm run test:e2e:api     # 22 API-теста
npm run test:e2e:chromium
npm run test:e2e:firefox
npm run test:e2e:mobile
npm run test:e2e:headed  # видимый браузер
npm run test:e2e:ui      # Playwright UI Mode
npm run test:e2e:demo-failure  # намеренное падение + артефакты
npm run test:load        # k6 smoke в Docker
```

Демонстрация на защите: `npm run test:e2e:ui` (интерактивный UI Mode) или `npm run test:e2e:headed -- --project=chromium-desktop` (видимый Chromium); отчёт — `npx playwright show-report tests/e2e/playwright-report`.

## 7. Дефекты D1–D3

Подробно по шаблону (заголовок, окружение, шаги, ожидаемый/фактический результат, серьёзность/приоритет, вложения, фикс) — в [defects.md](lab9/defects.md).

| ID | Суть | Где исправлено | Регрессионный тест | До фикса | После |
|---|---|---|---|---|---|
| D1 | `PUT /v1/me/cart/items/:bookId` принимал `quantity > stock` (200 вместо 409 `insufficient_stock`) | `BookBox-Server/src/cart.js` (блокировка строки `FOR KEY SHARE`, 409 `unavailableItems`), `docs/lab7/openapi.yaml` | `api.spec.js` → «корзина не принимает количество больше остатка (дефект D1)»; `BookBox-Server/test/backend.test.js` | ❌ 200 вместо 409 (`pre-fix-run.txt`) | ✅ |
| D2 | Вход из шапки вёл в `#cart` вместо `#account` | `BookBox-Web/src/shop.js` (`pendingRoute` по умолчанию `'account'`, сброс после входа/выхода) | `auth.spec.js` → «вход из шапки открывает аккаунт, а не корзину» (Chromium и Firefox) | ❌ открывалась корзина | ✅ |
| D3 | Повторный `DELETE /v1/me/cart/items/:bookId` возвращал 404 вместо идемпотентного 204 | `BookBox-Server/src/cart.js` (`if (!rowCount) return;`), `docs/lab7/openapi.yaml` | `api.spec.js` → «повторный DELETE позиции корзины идемпотентен (дефект D3)»; `BookBox-Server/test/backend.test.js` | ❌ 404 вместо 204 | ✅ |

Материалы логотипа, favicon и иконки мобильного приложения (план выполнения, задачи 3 и 10):

- Веб: `BookBox-Web/public/logo.svg` (горизонтальный логотип), `favicon.svg`, `favicon.ico` (16/32/48 PNG в ICO), `favicon-32x32.png`, `apple-touch-icon.png`; подключены в `BookBox-Web/index.html`, логотип заменяет текстовый `.brand` в шапке; палитра ЛР № 5 (`#2F5D62`, `#B08D57`, `#F7F4EE`).
- Мобильное приложение: `BookBox-Mobile/assets/icon.png` (1024×1024), `adaptive-icon.png` (прозрачный фон для Android adaptive icon), `favicon.png` (web); поля `icon`, `ios.icon`, `android.icon`, `android.adaptiveIcon`, `android.favicon`, `web.favicon` в `BookBox-Mobile/app.json`; статический тест проверяет наличие и формат PNG.
- Генератор ассетов: `scripts/lab9/generate-brand-assets.mjs` (SVG-разметка → PNG через Playwright Chromium → упаковка ICO).

## 8. Анализ нестабильности (flaky)

Финальный прогон: `expected: 156`, `unexpected: 0`, `flaky: 0`, `skipped: 0`; повторы не потребовались. На этапе разработки нестабильность стабилизирована так:

- асинхронная загрузка каталога — только web-first ожидания и `#results-body[aria-busy="false"]`, без `sleep`;
- данные — `catalog-seed.sql` и `reset.sql` в setup/teardown, уникальные покупатели, тестовые книги с `stock=1000`, восстановление остатков;
- UI-сессия — `sessionStorage` + guard, изоляция контекстов Playwright;
- скриншоты — `document.fonts.ready`, отключённые анимации/каретка, допуски `maxDiffPixelRatio: 0.03`, `threshold: 0.25`;
- в CI — `retries: 2` и `workers: 2` для компенсации редких сетевых/рендер-задержек; причины падений анализируются по trace/логам.

Подробная таблица «симптом → причина → стабилизация» — в [metrics.md](lab9/metrics.md).

## 9. Инжиниринг промптов

Раздел с исходными промптами, анализом вывода ИИ, итерациями уточнения и финальным проверенным кодом — [prompts.md](lab9/prompts.md). Кратко: ИИ применялся для каркаса POM/конфигурации, черновиков API-тестов и JSON-схем, SQL-фикстур, k6-сценария, workflow и SVG-ассетов; все результаты проверены локальными прогонами (`156 passed`, `15/15` unit, `10/10` server, k6 пороги ok, demo-failure exit 1) и CI; секреты и персональные данные в промпты не передавались.

## 10. Ограничения

- SonarCloud, Codacy, Snyk и DeepSource требуют внешних аккаунтов/токенов; вместо них во всех репозиториях используется GitHub CodeQL (`security-and-quality`) и синтаксические проверки `node --check`, а в подмодулях — их существующие workflow.
- Нативный UI мобильного приложения (жесты, safe area, клавиатура, иконка на устройстве) не входит в автоматизированный контур: в CI нет iOS/Android-симулятора; конфигурация и ассеты покрыты статическими тестами, пользовательский сценарий проверялся вручную в ЛР № 8.
- W3C Nu Checker и Lighthouse Mobile выполнены вручную в ЛР № 8; в ЛР № 9 доступность и адаптивность дополнительно автоматизированы через axe-core и Playwright.
- Визуальные эталоны сняты в Chromium; эталонные изображения чувствительны к версии шрифтов/ОС. В CI при расхождении на Linux эталоны обновляются в том же окружении; допуски смягчают различия сглаживания.
- Render free засыпает после простоя, CI не хранит секреты в репозитории; аккаунты с реальными данными не создавались.
- Вне объёма: оплата, письма, отслеживание доставки, отзывы, избранное, админ-панель — не реализованы в текущей версии и не автоматизировались.

## 11. Вклад участников

| Участник | Вклад в ЛР № 9 и задачи 8–12 |
|---|---|
| Назар | Веб-приложение и бизнес-логика (`shop-model.js`), юнит-тесты и покрытие, визуальные эталоны, логотип/favicon/иконка мобильного приложения, `app.json` и статические тесты, презентация |
| Тимофей | API-тесты и JSON-схемы, исправление D1/D3 и серверные тесты, k6 smoke, CI-workflow и демо-падение, compose-стек, дефекты D1–D3, итоговый отчёт, проверка ссылок и документации |

## 12. Выводы по готовности

- Автоматизация охватывает все критические пользовательские сценарии и контракт API: **96 определений / 156 запусков Playwright** + 15 модульных + 10 серверных тестов, все зелёные, skipped и flaky отсутствуют.
- Покрытие бизнес-логики **100 %** при пороге 60 %, покрытие требований **100 % (24/24)**, три найденных дефекта исправлены и защищены регрессионными тестами.
- Визуальная регрессия, доступность WCAG A/AA, адаптивность 375×812/1440×900 и нагрузочный smoke с запасом по порогам подтверждены.
- CI воспроизводит прогон на чистом окружении, публикует отчёты и артефакты, возвращает ненулевой код при падении; ручной workflow демонстрирует красный прогон с вложениями.
- Продукт готов к демонстрации и защите в объёме ЛР № 9; ограничения (нативный мобильный UI, внешние сервисы качества кода, бесплатный Render) задокументированы и не блокируют основные сценарии.
