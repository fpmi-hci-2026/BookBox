# BookBox

## Description
Онлайн-магазин книг с удобным каталогом, фильтрами по автору, жанру и издательству. Пользователи могут искать книги, читать отзывы, добавлять в избранное, оформлять заказы и отслеживать доставку. Для администраторов предусмотрено управление каталогом и обработка заказов. Приложение доступно в виде веб-сайта и мобильного приложения.

## Installation
```bash
git clone --recurse-submodules https://github.com/fpmi-hci-2026/BookBox.git
cd BookBox
npm ci
npm run check
```

Документация публикуется из каталога `docs/`. Для локального просмотра можно открыть `docs/index.md` в редакторе или запустить любой статический сервер.

## Infrastructure
- Docker Compose: `docker compose up --build -d` (web `:8080`, server `:3000`, PostgreSQL).
- CI/CD: GitHub Actions, файл `.github/workflows/ci.yml`.
- Swagger-артефакты: `npm run build:docs` → `dist/`.
- SonarQube: `infra/sonarqube/docker-compose.yml`, конфигурация `sonar-project.properties`.
- Публикация backend: `render.yaml`.
- Подробности: [инфраструктура](docs/lab4/infrastructure.md) и [план бэкенда](docs/lab4/backend-plan.md).

## Sub modules
- [BookBox-Web](https://github.com/fpmi-hci-2026/BookBox-Web) — веб-приложение.
- [BookBox-Server](https://github.com/fpmi-hci-2026/BookBox-Server) — серверное приложение.
- [BookBox-Mobile](https://github.com/fpmi-hci-2026/BookBox-Mobile) — мобильное приложение.

## Usage
Будет добавлено позже.

## Contributing
Авторы проекта: Назар Ращинский, Тимофей Карвацкий.
