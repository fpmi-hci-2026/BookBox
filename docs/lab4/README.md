# Лабораторная работа №4 — BookBox

Группа 11. Выполнены задания 1–6. Задания 1–5 предусмотрены критериями методички для группы, задание 6 выполнено дополнительно.

Отчёт о ходе выполнения: [docs/lab4.md](../lab4.md).

## Задания и результаты

| Задание | Владелец | Состояние | Результат |
|---|---|---|---|
| 1. Модель требований и реестр Use Case | Назар | Выполнено | [Требования и трассировка](requirements.md) |
| 2. Логическая и физическая модели БД | Назар | Выполнено | [Логическая модель](logical-model.md), [Физическая ERD](physical-model.md), [SQL PostgreSQL](schema.sql) |
| 3. Маршруты и OpenAPI | Тимофей | Выполнено | [Маршруты](routes.md), [OpenAPI 3.0.3](openapi.yaml), [Swagger UI](api.html) |
| 4. Mock-сервер и проверка API | Тимофей | Выполнено | [Mock-проверка](mock-testing.md), [протокол](mock-test-results.json) |
| 5. MCP-сервер | Назар | Выполнено | [Документация и запуск](mcp/README.md), [протокол Inspector](mcp/inspector-results.json) |
| 6. Инфраструктура и CI/CD | Тимофей | Выполнено | [Инфраструктура](infrastructure.md), [план бэкенда](backend-plan.md), [диаграмма](infrastructure.puml) |

## Полный набор артефактов

- [Техническое задание BookBox](task.md) — требования задания 1, источники контракта и критерии приёмки для следующих этапов.
- [Модель требований и реестр Use Case](requirements.md) — акторы, US, API-FR, UC и правила доступа.
- [Логическая модель данных](logical-model.md) — 18 сущностей и связи.
- [Физическая ER-модель](physical-model.md), [PlantUML](physical-model.puml), [SQL](schema.sql) — схема PostgreSQL.
- [Маршруты и конечные точки](routes.md) — ресурсы, методы, тела запросов, коды и трассировка UC → endpoint.
- [OpenAPI 3.0.3](openapi.yaml) — машиночитаемый контракт с примерами.
- [Swagger UI](api.html) — интерактивная документация для GitHub Pages.
- [Mock-проверка](mock-testing.md) — запуск Prism, импорт в SwaggerHub/Bruno/Postman и результаты 44 проверок.
- [Протокол проверки](mock-test-results.json) — машинные результаты.
- [Инфраструктура](infrastructure.md) — Docker, CI/CD, Swagger, SonarQube, Render и ограничения.
- [План работ по бэкенду](backend-plan.md) — пять спринтов, 45 задач, ветки и матрица трассировки.
- [Диаграмма инфраструктуры](infrastructure.puml) — PlantUML локального и облачного контуров.

## Запуск Mock-сервера

```bash
npm ci
npm run mock:api
```

Проверка контракта:

```bash
npm run test:api
```

Проверка инфраструктуры без Docker:

```bash
npm run test:infra    # тесты Hello World backend
npm run test:config   # Compose, Render, GitHub Actions, OpenAPI
npm run build:docs    # Swagger-артефакты в dist/
npm run check         # все три проверки
```

Запуск контейнеров на машине с Docker:

```bash
docker compose up --build -d
```

## Зависимости и допущения

- Задания 3–4 построены на требованиях и моделях из заданий 1–2.
- Для физической схемы выбрана PostgreSQL как проектное допущение; репозиторий BookBox-Server пока не содержит реализации, поэтому перед подключением схемы выбор нужно подтвердить.
- Схема описывает MVP API и включает каталог, аккаунты и роли, корзину, избранное, заказы, платежи, предзаказы, отзывы, уведомления и данные для аналитики.
- Mock-сервер проверяет контракт, но не реализует бизнес-логику: остатки, роли, владение заказом и идемпотентность должны проверяться сервером.
- GitHub Pages публикует документацию из `lab4:/docs`. Доступны [Swagger UI](https://fpmi-hci-2026.github.io/BookBox/lab4/api.html) и [документация MCP](https://fpmi-hci-2026.github.io/BookBox/lab4/mcp/).
- Задание 6 проверено без Docker: YAML-конфигурации разобраны, backend запущен локально, 6/6 тестов пройдены. Сборка образов, SonarQube и Render требуют Docker и внешних секретов; порядок проверки описан в [отчёте](infrastructure.md#15-проверка-и-ограничения).

## Источники

- [Методичка ЛР4](../../labs/ПЧМИ%20ЛабРабота4%202026-2027.pdf)
- [Отчёт ЛР3](../lab3.md)
