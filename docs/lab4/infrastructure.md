# ЛР4, задание 6. Инфраструктура проекта BookBox

Задание выполнено в объёме, который можно воспроизвести в учебной среде: подготовлены структура репозиториев, правила ветвления, план работ, Docker-конфигурации, CI/CD, генерация Swagger, SonarQube и манифест Render. Контейнеры и облачный deploy не запускались на этой машине, потому что Docker и аккаунт Render недоступны; это ограничение и способ проверки описаны в разделах 8 и 15.

## 1. Подход

Инфраструктура строится вокруг основного репозитория `BookBox` и трёх submodule-репозиториев `BookBox-Server`, `BookBox-Web`, `BookBox-Mobile`. Основной репозиторий хранит документацию, контракт OpenAPI, Mock-проверку, общие инфраструктурные файлы и CI. Submodules отвечают за отдельные приложения.

Выбран стек демонстрационного окружения:

| Слой | Технология | Обоснование |
|---|---|---|
| Backend | Node.js 22, HTTP-сервер без зависимостей | Совпадает с MCP-сервером и Mock-проверкой, быстро собирается |
| Web | Nginx 1.27 + статическая страница | Проверяет раздачу статики и reverse proxy к API |
| БД | PostgreSQL 16 | Соответствует физической модели ЛР4 |
| Контейнеры | Dockerfile + Docker Compose | Локальный запуск одной командой |
| CI/CD | GitHub Actions | Встроен в GitHub, не требует отдельного сервера |
| Качество | SonarQube 10.7 Community + SonarCloud | Локальная и облачная проверка |
| Публикация | GitHub Pages + Render | Документация и бесплатный хостинг MVP |

## 2. Репозитории и ветки

| Репозиторий | Назначение | Ветки |
|---|---|---|
| [BookBox](https://github.com/fpmi-hci-2026/BookBox) | Документация, API, инфраструктура, отчёты | `main`, `develop`, `feature/*`, `lab4`, `lab5` |
| [BookBox-Server](https://github.com/fpmi-hci-2026/BookBox-Server) | Серверное приложение | `main`, `develop`, `feature/*` |
| [BookBox-Web](https://github.com/fpmi-hci-2026/BookBox-Web) | Веб-приложение | `main`, `develop`, `feature/*` |
| [BookBox-Mobile](https://github.com/fpmi-hci-2026/BookBox-Mobile) | Мобильное приложение | `main`, `develop`, `feature/*` |

Правила:

- `main` — production, защищённая ветка, только merge из `develop` через pull request.
- `develop` — тестовая версия и интеграция, сюда идут `feature/*` и `fix/*`.
- `feature/<id>-<slug>` — одна задача или один вертикальный срез.
- `release/<version>` — стабилизация перед релизом, затем merge в `main` и обратно в `develop`.
- `lab4` и `lab5` — учебные ветки; они не участвуют в production-релизе.
- Merge только после зелёного CI и одного approval. Автор не approving собственный PR.
- Коммиты в формате Conventional Commits.

Полные правила и распределение задач: [план работ по бэкенду](backend-plan.md).

## 3. GitHub Projects

Предусмотрены четыре проекта: «Дизайн и проектирование приложений», «Разработка API и бизнес-логики», «Разработка веб-приложения», «Разработка мобильного приложения». Задачи B-01…B-45 из [плана](backend-plan.md) заводятся по шаблону [`.github/ISSUE_TEMPLATE/task.md`](https://github.com/fpmi-hci-2026/BookBox/blob/main/.github/ISSUE_TEMPLATE/task.md).

Поля доски: `Status`, `Area`, `Sprint`, `Estimate`, `API-FR`, `UC`. Статусы: Backlog → Ready → In progress → Review → Done. Связь issue и pull request задаётся через `Closes #<number>`.

Создание проектов, приглашение участников и настройка Slack требуют прав владельца организации. В этом окружении нет доступа к GitHub API, поэтому доска и мессенджер описаны как организационный шаг; файлы шаблонов уже добавлены в репозиторий.

## 4. План работ по бэкенду

План разбит на пять спринтов:

| Спринт | Содержание | Задачи |
|---|---|---|
| 0 | Инфраструктура, CI, Docker, SonarQube, скелет сервера | B-01…B-05 |
| 1 | Каталог, поиск, регистрация, вход, профиль | B-10…B-15 |
| 2 | Корзина, избранное, заказ, оплата, доставка | B-20…B-26 |
| 3 | Предзаказы, уведомления, отзывы, админка, аналитика | B-30…B-35 |
| 4 | Контрактные тесты, безопасность, quality gate, deploy | B-40…B-45 |

Для каждой задачи указаны требования API-FR, Use Case, исполнитель, оценка в story points, зависимости и критерии приёмки. Матрица трассировки API-FR → UC → задача приведена в [плане](backend-plan.md#5-матрица-трассировки).

## 5. Документация

- Отчёт ЛР4: [docs/lab4.md](../lab4.md).
- Каталог артефактов: [docs/lab4/README.md](README.md).
- API: [OpenAPI](openapi.yaml), [Swagger UI](api.html), [маршруты](routes.md), [Mock-проверка](mock-testing.md).
- Инфраструктура: [этот документ](infrastructure.md), [план работ](backend-plan.md), [диаграмма](infrastructure.puml).
- GitHub Pages: `https://fpmi-hci-2026.github.io/BookBox/lab4.html` и `.../lab4/api.html`.
- GitHub Wiki: страницы «Лабораторная работа 4», «MCP-сервер BookBox», «Инфраструктура BookBox».

## 6. Автоматические тесты

| Проверка | Команда | Что проверяет |
|---|---|---|
| Контракт API | `npm run test:api` | 44 запроса к Prism: успешные и ошибочные сценарии |
| Сервер Hello World | `npm run test:infra` | 6 тестов маршрутов, healthcheck и problem+json |
| YAML-конфигурации | `npm run test:config` | Compose, Render, GitHub Actions, OpenAPI |
| Swagger-сборка | `npm run build:docs` | Структура OpenAPI, локальные `$ref`, артефакты `dist/` |
| Полный локальный прогон | `npm run check` | Тесты сервера + конфигурации + Swagger |

CI выполняет те же команды. Сборка Docker-образов начинается только после успешных тестов.

## 7. Диаграмма инфраструктуры

![Инфраструктура BookBox](../images/lab4/infrastructure.svg)

_Рисунок 1. Компоненты разработки, CI/CD и доставки BookBox. Исходник: [infrastructure.puml](infrastructure.puml)._

Схема показывает два контура:

- локальный: Docker Compose поднимает `web` (Nginx), `server` (Node.js) и `db` (PostgreSQL); Prism и SonarQube запускаются отдельно;
- облачный: GitHub Actions собирает образы, публикует документацию на GitHub Pages, отправляет deploy hook в Render; Render запускает backend-контейнер и статический веб-сайт.

## 8. Docker-инфраструктура

Файлы:

- [`docker-compose.yml`](https://github.com/fpmi-hci-2026/BookBox/blob/main/docker-compose.yml) — основной стек.
- [`infra/server/Dockerfile`](https://github.com/fpmi-hci-2026/BookBox/blob/main/infra/server/Dockerfile) — backend на `node:22-alpine`, non-root пользователь, healthcheck.
- [`infra/web/Dockerfile`](https://github.com/fpmi-hci-2026/BookBox/blob/main/infra/web/Dockerfile) — Nginx со статической страницей.
- [`infra/web/nginx.conf`](https://github.com/fpmi-hci-2026/BookBox/blob/main/infra/web/nginx.conf) — раздача страницы и proxy `/api/`, `/health` к `server:3000`.
- [`infra/sonarqube/docker-compose.yml`](https://github.com/fpmi-hci-2026/BookBox/blob/main/infra/sonarqube/docker-compose.yml) — локальный SonarQube с PostgreSQL.

| Сервис | Образ / сборка | Порт | Healthcheck | Зависимость |
|---|---|---:|---|---|
| `db` | `postgres:16-alpine` | внутри сети | `pg_isready` | — |
| `server` | `infra/server/Dockerfile` | `3000` | `GET /health` | `db` healthy |
| `web` | `infra/web/Dockerfile` | `8080` | `GET /` | `server` healthy |

При первом старте PostgreSQL применяет [`docs/lab4/schema.sql`](schema.sql) через `docker-entrypoint-initdb.d`. Это демонстрирует связь инфраструктуры с физической моделью ЛР4; backend Hello World пока не обращается к таблицам.

Команды:

```bash
docker compose up --build -d
docker compose ps
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/api/v1/books
curl http://127.0.0.1:8080/api/v1/books
docker compose logs -f server
docker compose down -v
```

Синтаксис Compose, Dockerfile, Render и workflow проверен командой `npm run test:config`. Запуск контейнеров на этой машине не выполнялся: `docker` не установлен.

## 9. Hello World приложения

### Backend

[`infra/server/src/server.mjs`](https://github.com/fpmi-hci-2026/BookBox/blob/main/infra/server/src/server.mjs) — HTTP-сервер без внешних зависимостей.

| Метод | Маршрут | Ответ |
|---|---|---|
| GET | `/` | имя сервиса, версия, окружение, список маршрутов |
| GET | `/health` | `status: ok`, версия, uptime |
| GET | `/api/v1/books` | две демонстрационные книги, `total`, `page`, `pageSize` |
| GET | `/api/v1/books/{id}` | одна книга или `404` в формате problem+json |

Проверка без Docker:

```bash
npm ci
npm run test:infra
PORT=3100 node infra/server/src/server.mjs
curl http://127.0.0.1:3100/health
```

Фактический результат на этой машине:

```text
health: status=ok service=BookBox-Server version=0.1.0
books: total=2 first=Мастер и Маргарита price=24.9 BYN
```

### Web

[`infra/web/index.html`](https://github.com/fpmi-hci-2026/BookBox/blob/main/infra/web/index.html) — страница «BookBox Web — Hello World» в палитре A. Nginx проксирует `/api/` и `/health` к backend, поэтому страница проверяет не только статику, но и связность контейнеров.

## 10. CI/CD

Workflow: [`.github/workflows/ci.yml`](https://github.com/fpmi-hci-2026/BookBox/blob/main/.github/workflows/ci.yml). Запуск: push в `main`, `develop`, `lab4`, `lab5`, pull request и ручной `workflow_dispatch`.

| Job | Что делает | Результат |
|---|---|---|
| `contract` | `npm ci`, 44 Mock-проверки, `build:docs`, проверка манифеста | артефакт `swagger-dist` |
| `infrastructure` | тесты сервера и YAML-конфигураций | отчёт `node:test` |
| `reports` | проверка ЛР № 5 и сборка сайта из `docs/` | артефакт `bookbox-reports-1-5` с HTML-отчётами и приложениями |
| `docker` | сборка двух образов, `docker compose config --quiet` | проверенная сборка |
| `sonarqube` | покрытие и SonarQube Scan | quality gate при наличии `SONAR_TOKEN` |
| `deploy` | POST в Render deploy hook | deploy только из `main` |

Правила:

- `concurrency` отменяет устаревшие прогоны той же ветки.
- Секреты `SONAR_TOKEN`, `SONAR_HOST_URL`, `RENDER_DEPLOY_HOOK_URL` задаются в настройках репозитория.
- При отсутствии секретов CI пропускает анализ SonarQube и вызов Render. Тесты, сборка документации и проверка Docker выполняются.
- GitHub Pages автоматически публикует `/docs` из ветки `main`. Артефакт CI сохраняет ту же структуру сайта вместе с приложениями к отчётам.

## 11. Генерация Swagger при сборке

Скрипт [`scripts/lab4/generate-swagger.mjs`](https://github.com/fpmi-hci-2026/BookBox/blob/main/scripts/lab4/generate-swagger.mjs):

1. Проверяет версию OpenAPI 3.0.3, наличие `info.title` и `paths`.
2. Считает маршруты, операции и схемы.
3. Проверяет, что все локальные `#/components/schemas/...` определены.
4. Копирует `openapi.yaml` и `api.html` в `dist/`.
5. Пишет `dist/swagger-build.json` с SHA-256, датой и количеством элементов.

Команда и фактический результат:

```text
npm run build:docs
Swagger build: 27 paths, 35 operations, 47 schemas, sha256 1e478d9cbc58…
```

Артефакт `swagger-dist` сохраняется в GitHub Actions на 14 дней. Тот же контракт используется Prism, Swagger UI на GitHub Pages и будущими контрактными тестами.

## 12. SonarQube

Локальный запуск:

```bash
docker compose -f infra/sonarqube/docker-compose.yml up -d
# http://localhost:9000, сменить пароль admin
sonar-scanner \
  -Dsonar.host.url=http://localhost:9000 \
  -Dsonar.token=<token>
```

Конфигурация: [`sonar-project.properties`](https://github.com/fpmi-hci-2026/BookBox/blob/main/sonar-project.properties). Анализируются `infra/server/src` и `scripts`, тесты — `infra/server/test`; `node_modules`, `docs`, `mockups` исключены. В CI используется `SonarSource/sonarqube-scan-action` и секреты `SONAR_TOKEN`/`SONAR_HOST_URL`. Для облачной версии достаточно заменить `SONAR_HOST_URL` на `https://sonarcloud.io` и указать organization/project key.

Локальный SonarQube и облачный quality gate не запускались: нет Docker и токена. Конфигурация и шаг CI подготовлены.

## 13. Развёртывание в Render

Манифест: [`render.yaml`](https://github.com/fpmi-hci-2026/BookBox/blob/main/render.yaml).

| Сервис | Тип | Источник | Проверка |
|---|---|---|---|
| `bookbox-server` | Docker web service | `infra/server/Dockerfile` | `GET /health` |
| `bookbox-web` | static site | `infra/web` | главная страница |

Порядок:

1. Владелец репозитория подключает `render.yaml` через Render Blueprint.
2. Проверяет публичный URL backend и заменяет `bookbox-server.onrender.com` в rewrites статического сайта.
3. Добавляет `RENDER_DEPLOY_HOOK_URL` в GitHub Secrets.
4. После merge в `main` job `deploy` вызывает hook; Render собирает образ и выполняет healthcheck.

Ограничение: аккаунт Render и deploy hook недоступны, поэтому облачный URL не создан. Локальный эквивалент проверен запуском Node-сервера; Docker-эквивалент описан командами Compose.

## 14. Вклад участников и коммиты

| Работа | Участник | Коммит / артефакт |
|---|---|---|
| Задания 1–4: требования, БД, OpenAPI, Mock | Назар | `bc9bba7` |
| Задание 5: MCP-сервер и Inspector | Назар | `1caa6f6` |
| Задание 6: план, Docker, CI, SonarQube, Render, отчёт | Тимофей | `docs: complete BookBox lab4 task 6` (этот коммит) |
| ЛР5, задания 1–2: визуальное исследование и адаптивные макеты | Назар | `b0c6455`, `edc1361` |
| Ревью контракта, Mock-проверка, публикация | Тимофей | `bb4c7b3`, `15b0a18` |

Распределение задач по спринтам и ответственным приведено в [плане](backend-plan.md#4-план-по-спринтам). Коммиты проверяются через `git log --oneline --all`; issue и PR связываются через GitHub Projects.

## 15. Проверка и ограничения

| Проверка | Команда | Результат |
|---|---|---|
| Тесты backend | `npm run test:infra` | 6/6 pass |
| Конфигурации | `npm run test:config` | 3 сервиса Compose, 2 сервиса Render, 5 jobs CI, 27/35 OpenAPI |
| Swagger | `npm run build:docs` | 27 paths, 35 operations, 47 schemas |
| Контракт API | `npm run test:api` | 44/44 pass |
| Запуск backend | `PORT=3100 node infra/server/src/server.mjs` | `/health` → `ok`, каталог → 2 книги |
| Docker build / compose up | `docker compose up --build` | не выполнен: Docker не установлен |
| SonarQube | `sonar-scanner` | не выполнен: нет Docker и токена |
| Render deploy | deploy hook | не выполнен: нет аккаунта и секрета |
| GitHub Projects / Slack | — | не созданы: нет прав организации |

Что сделать при появлении доступа:

1. Установить Docker Desktop и выполнить `docker compose up --build`.
2. Запустить SonarQube, получить токен, добавить `SONAR_TOKEN` в GitHub Secrets.
3. Подключить `render.yaml`, добавить `RENDER_DEPLOY_HOOK_URL`, проверить публичный `/health`.
4. Создать проекты GitHub и каналы Slack, перенести задачи B-01…B-45.
5. Включить branch protection для `main` и `develop`, требовать job `CI`.

## Источники

- [Как построить окружение разработки, Southbridge](https://habr.com/ru/company/southbridge/blog/329262/)
- [Docker Compose documentation](https://docs.docker.com/compose/)
- [GitHub Actions documentation](https://docs.github.com/actions)
- [Render Blueprint specification](https://render.com/docs/blueprint-spec)
- [SonarQube documentation](https://docs.sonarsource.com/sonarqube/latest/)
- Методические указания к ЛР4, БГУ, 2026–2027
