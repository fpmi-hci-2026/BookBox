# BookBox

[![Lab 9 CI](https://github.com/fpmi-hci-2026/BookBox/actions/workflows/lab9.yml/badge.svg?branch=main)](https://github.com/fpmi-hci-2026/BookBox/actions/workflows/lab9.yml)
[![BookBox-Server CI](https://github.com/fpmi-hci-2026/BookBox-Server/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/fpmi-hci-2026/BookBox-Server/actions/workflows/ci.yml)
[![BookBox-Web CI](https://github.com/fpmi-hci-2026/BookBox-Web/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/fpmi-hci-2026/BookBox-Web/actions/workflows/ci.yml)
[![BookBox-Mobile CI](https://github.com/fpmi-hci-2026/BookBox-Mobile/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/fpmi-hci-2026/BookBox-Mobile/actions/workflows/ci.yml)

## Description

**BookBox** — онлайн-магазин книг с веб-приложением, мобильным приложением (Android/iOS), REST API, PostgreSQL и MCP-сервером для ИИ-агентов. Покупатель ищет книги по названию, автору, ISBN, жанру, издательству, цене и наличию, открывает карточку с ценой и остатком, регистрируется и входит, управляет корзиной, оформляет заказ (курьер, почта, самовывоз; подарочная упаковка) и видит его в истории. Администратор управляет книгами (список, поиск, создание, редактирование, архивирование через веб-интерфейс и `/v1/admin/books`). Отзывы, расширенная админ-панель заказов и пользователей остаются в требованиях вне реализованного объёма ЛР № 7–9.

**Стек:** Vite + JavaScript (веб), React Native + Expo (мобильное), Node.js + Express + `pg` + JWT (сервер), PostgreSQL 17, MCP SDK, Playwright + axe-core + Ajv + `node:test`/c8 + k6 (тесты), Docker Compose, GitHub Actions + CodeQL, Render.

**Палитра бренда:** `--deep #2F5D62`, `--deep-dark #24494D`, `--gold #B08D57`, `--paper #F7F4EE`. Логотип и favicon веба — в `BookBox-Web/public/` (знак `branding/bookbox-mark.png`, `favicon.ico`, `favicon-48.png`, `apple-touch-icon.png`), иконка мобильного приложения — `BookBox-Mobile/assets/branding/icon.png`.

## Installation

Требования: Node.js ≥ 22 (проверено на 24.10.0), npm, Docker Desktop, Git.

```bash
# Клонировать репозиторий с подмодулями
git clone --recurse-submodules https://github.com/fpmi-hci-2026/BookBox.git
cd BookBox
npm ci
npx playwright install --with-deps chromium firefox
```

Зависимости подмодулей:

```bash
npm --prefix BookBox-Server ci
npm --prefix BookBox-Web ci
npm --prefix BookBox-Mobile ci
```

Сборка (в каждом репозитории проверка качества кода и тесты выполняются до сборки):

```bash
npm --prefix BookBox-Web run build
npm --prefix BookBox-Mobile run build -- --max-workers 2
```

Инфраструктура и план ЛР № 4 сохранены в [документации](docs/lab4/infrastructure.md) и [плане бэкенда](docs/lab4/backend-plan.md).

## Sub modules

- [BookBox-Web](https://github.com/fpmi-hci-2026/BookBox-Web) — веб-приложение (Vite SPA).
- [BookBox-Server](https://github.com/fpmi-hci-2026/BookBox-Server) — серверное приложение (Express, PostgreSQL, REST API).
- [BookBox-Mobile](https://github.com/fpmi-hci-2026/BookBox-Mobile) — мобильное приложение (React Native, Expo).

## Usage

### Локальный запуск

```bash
# 1. Поднять тестовый стек (web :8081, API :3001, PostgreSQL :5433)
docker compose -f deploy/lab9/compose.yml up -d --build --wait

# 2. Открыть приложение
#    веб-каталог: http://127.0.0.1:8081
#    API health:  http://127.0.0.1:3001/health
#    API books:   http://127.0.0.1:3001/v1/books

# Остановить
docker compose -f deploy/lab9/compose.yml down --volumes --remove-orphans
```

Рабочий стек ЛР № 7 — `deploy/lab7/compose.yml` ([инструкция](docs/lab7/deploy.md)). Подробности по API — [docs/lab7/api.md](docs/lab7/api.md), [OpenAPI](docs/lab7/openapi.yaml).

### Автоматизированные тесты (ЛР № 9)

Запускаются из корня `BookBox`; если стек не поднят, Playwright поднимет `deploy/lab9/compose.yml` автоматически и применит SQL-фикстуры.

```bash
npm run test:e2e           # полный прогон Playwright: 185 запусков / 115 определений (Chromium, Firefox, mobile 375x812, админ-CRUD)
npm run test:e2e:ui        # Playwright UI Mode (интерактивная демонстрация)
npm run test:e2e:headed    # видимый Chromium, без @visual
npm run test:e2e:chromium  # только базовый chromium-desktop
npm run test:e2e:firefox   # только базовый firefox-desktop
npm run test:e2e:mobile    # только mobile-chromium (375x812, покупательские @mobile)
npm run test:e2e:admin     # административные проекты admin-chromium, admin-firefox, admin-mobile (@admin)
npm run test:e2e:api       # только API-тесты (@api): 22 в chromium-desktop + 6 административных в admin-chromium
npm run test:unit          # модульные тесты BookBox-Web (15 тестов)
npm run test:coverage      # модульные тесты + покрытие c8 (порог 60 %, фактически 100 %)
npm run test:load          # нагрузочный k6 smoke через Docker (5 итераций/с x 15 с)
npm run test:lab9          # test:coverage + test:e2e
npm run test:e2e:demo-failure  # намеренно падающий тест @demo-failure (exit 1 + артефакты)

# Отдельные конфигурации
npm run test:api           # mock-проверка OpenAPI (Prism)
npm run test:api:live      # сверка живого API с OpenAPI на PostgreSQL
npm run test:lab5          # проверка руководства по стилям, ссылок и HTML
```

Подробное описание архитектуры, POM, переменных окружения и отчётов — в [tests/e2e/README.md](tests/e2e/README.md).

### Показатели тестирования

| Показатель | Значение |
|---|---:|
| Модульные тесты (`node:test` + `c8`) | 15/15, покрытие `shop-model.js` **100 %** (порог 60 %) |
| Серверные интеграционные тесты | 14/14 |
| Playwright API-тесты | 28/28 (22 покупательских + 6 административных) |
| Playwright UI/E2E (6 проектов) | 157/157 (87 определений) |
| **Playwright всего** | **185/185** за 2.6 мин, skipped 0, flaky 0 |
| Визуальные эталоны / axe WCAG A/AA | 4 / 7 экранов (+ skip-link), 0 нарушений |
| k6 smoke `GET /v1/books` (5/с × 15 с) | 75 итераций, 0 ошибок, p95 ≈ 12.2 мс |
| Покрытие требований | 26/26 (100 %) |
| Дефекты | 4 найдено, 4 исправлено и закрыто регрессиями (D1–D4) |

### CI и отчёты

- **Успешный прогон `Lab 9 CI`:** [50609783184](https://github.com/fpmi-hci-2026/BookBox/actions/runs/50609783184) (коммит [`33d9f10`](https://github.com/fpmi-hci-2026/BookBox/commit/33d9f100d29bf0d87b17bd6176d6b6735c0d33e4)) — jobs `quality` (CodeQL), `unit` (покрытие), `e2e` (Playwright + артефакты), `load` (k6).
- **Намеренно упавший `Lab 9 failed-run demo`:** [50609787620](https://github.com/fpmi-hci-2026/BookBox/actions/runs/50609787620) (тег `lab9-demo-failure`) — красный статус, артефакты `lab9-demo-playwright-report` и `lab9-demo-failure-artifacts` (JUnit, JSON, trace, скриншот, видео).
- **CI подмодулей на `lab9`:** `BookBox-Server` — [50609672732](https://github.com/fpmi-hci-2026/BookBox-Server/actions/runs/50609672732) (коммит [`b41c547`](https://github.com/fpmi-hci-2026/BookBox-Server/commit/b41c547f57524953e9345e70a4bc372870f7a3d8)), `BookBox-Web` — [50609683372](https://github.com/fpmi-hci-2026/BookBox-Web/actions/runs/50609683372) (коммит [`1f54bb9`](https://github.com/fpmi-hci-2026/BookBox-Web/commit/1f54bb910f9e65ca54b49ca056985cb47642f302)), `BookBox-Mobile` — [50609676969](https://github.com/fpmi-hci-2026/BookBox-Mobile/actions/runs/50609676969) (коммит [`0d7bd61`](https://github.com/fpmi-hci-2026/BookBox-Mobile/commit/0d7bd6178cbe1bc3381eabac89fc2cdfef6e8577)).
- Артефакты `Lab 9 CI`: `lab9-unit-coverage`, `lab9-playwright-report` (HTML), `lab9-playwright-results` (JUnit XML, JSON, trace, скриншоты, видео, логи контейнеров), `lab9-k6-summary`.
- Локальные отчёты: `tests/e2e/playwright-report/index.html` (`npx playwright show-report tests/e2e/playwright-report`), `tests/e2e/test-results/junit.xml`, `results.json`, `BookBox-Web/coverage/`, `tests/load/k6-summary.json`.

### Облачный запуск (Render)

- API: https://bookbox-server-c7u8.onrender.com (`/health`, `/v1/books`)
- Веб-каталог: https://bookbox-web.onrender.com
- Blueprint: [`render.yaml`](render.yaml); деплой запускается после успешных проверок при наличии секрета `RENDER_DEPLOY_HOOK_URL`. Бесплатные сервисы Render засыпают после простоя.

### Документация

- [Отчёт ЛР № 9](docs/lab9.md) ([PDF](docs/lab9-report.pdf)) · [тест-план](docs/lab9/test-plan.md) · [чек-листы](docs/lab9/checklists.md) · [тест-кейсы](docs/lab9/test-cases.md) · [трассируемость](docs/lab9/traceability.md) · [дефекты](docs/lab9/defects.md) · [метрики](docs/lab9/metrics.md) · [инжиниринг промптов](docs/lab9/prompts.md)
- [Итоговый отчёт по всем лабораторным работам](docs/final-report.md) ([PDF](docs/final-report.pdf))
- [Презентация проекта](docs/presentation.md) ([PDF](docs/presentation.pdf), [HTML](docs/presentation.html))
- [Все отчёты и навигация по документации](docs/README.md) · [главная страница документации](docs/index.md)
- [README автоматизированных тестов](tests/e2e/README.md)

## Contributing

Авторы проекта: **Назар Ращинский** (веб- и мобильное приложения, MCP, дизайн и брендинг) и **Тимофей Карвацкий** (сервер, REST API, тестирование, CI/CD, развёртывание).

Перед отправкой изменений убедитесь, что проходят `npm run test:lab9`, `npm --prefix BookBox-Server test` и соответствующие проверки подмодулей; секреты и файлы `.env` в репозиторий не добавляются.
