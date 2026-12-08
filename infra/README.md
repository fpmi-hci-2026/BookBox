# BookBox — инфраструктура

Каталог содержит демонстрационные приложения и конфигурации для задания 6 ЛР4.

| Путь | Назначение |
|---|---|
| `server/` | Hello World backend на Node.js |
| `web/` | Hello World страница и Nginx |
| `sonarqube/` | локальный SonarQube в Docker Compose |

Основной стек описан в [`../docker-compose.yml`](../docker-compose.yml). Полная документация — [`../docs/lab4/infrastructure.md`](../docs/lab4/infrastructure.md).

```bash
npm run test:infra
npm run test:config
npm run build:docs
docker compose up --build -d
```
