# BookBox: контейнерный запуск и публикация

Инструкция относится к ЛР № 7 и ЛР № 8. Один и тот же стек используется локально и как основа для облачного развёртывания.

## Состав стека

| Сервис | Образ или сборка | Порт | Назначение |
|---|---|---|---|
| `db` | `postgres:17-alpine` | `5432` | Основная база `bookbox` и тестовая `bookbox_test` |
| `server` | `BookBox-Server/Dockerfile` | `3000` | REST API, миграции и учебный каталог |
| `web` | `BookBox-Web/Dockerfile` | `8080` | Собранный Vite-каталог и прокси `/v1` к API |

Сервер при старте применяет миграции, потому что в compose задано `RUN_MIGRATIONS=true`. Учебные данные загружаются при `RUN_SEED=true`; повторная загрузка не дублирует книги и не сбрасывает остатки. В образе сервер слушает `0.0.0.0`, а health-check обращается к `/health`.

## Локальный запуск

Нужен Docker Desktop с Compose v2. Из корня репозитория:

```bash
git clone --branch lab7 --recurse-submodules https://github.com/fpmi-hci-2026/BookBox.git
cd BookBox
docker compose -f deploy/lab7/compose.yml up -d --build
```

Проверка состояния и логов:

```bash
docker compose -f deploy/lab7/compose.yml ps
docker compose -f deploy/lab7/compose.yml logs --follow server
```

Адреса после запуска:

- веб-каталог — [http://127.0.0.1:8080](http://127.0.0.1:8080);
- API напрямую — [http://127.0.0.1:3000/v1/books](http://127.0.0.1:3000/v1/books);
- health-check — [http://127.0.0.1:3000/health](http://127.0.0.1:3000/health).

Проверка каталога и границы цены 30 BYN:

```bash
curl --fail --silent 'http://127.0.0.1:3000/v1/books?maxPrice=30&sort=price_asc' \
  | jq -c '{total, titles: [.items[].title]}'
```

Ожидаемый результат: `{"total":3,"titles":["1984","Мастер и Маргарита","Мёртвые души"]}`.

Интеграционные тесты сервера используют отдельную базу `bookbox_test`, которую создаёт скрипт инициализации контейнера:

```bash
TEST_DATABASE_URL=postgresql://bookbox:local-bookbox@127.0.0.1:5432/bookbox_test \
  npm --prefix BookBox-Server test
```

Остановка с удалением данных:

```bash
docker compose -f deploy/lab7/compose.yml down --volumes
```

Без `--volumes` база и учебные остатки сохраняются между запусками.

## Публикация в Render

Для сервера за одним доверенным обратным прокси задайте `TRUST_PROXY=1`: это позволяет учитывать IP клиента при ограничении частоты запросов. Локально и при прямом доступе оставьте `TRUST_PROXY=0`. Применяйте эту настройку только если сервер действительно доступен через один доверенный прокси.

В каталоге `deploy/lab7` сохранён [`render.yaml`](../../deploy/lab7/render.yaml). Blueprint создаёт базу PostgreSQL, API в Docker и статический веб-каталог.

1. В Render откройте **New → Blueprint** и подключите репозиторий `fpmi-hci-2026/BookBox`, ветку `lab7` или `lab8`. Blueprint доступен не во всех разделах панели; сервисы можно создать вручную тем же набором параметров: **Postgres** (`bookbox-db`) → **Web Service** (Docker, ветка, `Dockerfile` `BookBox-Server/Dockerfile`, контекст `BookBox-Server`, health-check `/health`) → **Static Site** (ветка, корень `BookBox-Web`, сборка `npm ci && npm run build`, каталог публикации `dist`).
2. Проверьте имена сервисов. Если `bookbox-server` или `bookbox-web` уже заняты, Render добавит суффикс. Тогда обновите `CORS_ORIGINS` у API и `VITE_API_URL` у веба. `VITE_API_URL` подставляется Vite при сборке, поэтому после её изменения нажмите **Manual Deploy → Clear build cache & deploy**.
3. Дождитесь сборки. API должен ответить на `/health`, а каталог — на `/v1/books`.
4. Скопируйте deploy hook API: **Settings → Deploy Hook**. Добавьте его в GitHub: **BookBox → Settings → Secrets and variables → Actions → New repository secret**, имя `RENDER_DEPLOY_HOOK_URL`.
5. После этого job `Deploy the API to Render` в workflow `Lab 7–8 CI` запускает публикацию при каждом push в `lab7` или `lab8`. Без секрета job завершается с сообщением о пропуске, а не с ошибкой.

Проверка опубликованного API (фактические адреса этой публикации):

```bash
BASE_URL=https://bookbox-server-c7u8.onrender.com/v1
curl --fail --silent "$BASE_URL/books?maxPrice=30&sort=price_asc" \
  | jq -c '{total, titles: [.items[].title]}'
curl --fail --silent https://bookbox-server-c7u8.onrender.com/health
```

```text
{"total":3,"titles":["1984","Мастер и Маргарита","Мёртвые души"]}
{"status":"ok"}
```

Веб-каталог открывается по адресу [bookbox-web.onrender.com](https://bookbox-web.onrender.com) и обращается к API по `VITE_API_URL`. Для кросс-доменных запросов сервер включает CORS только для источника из `CORS_ORIGINS`.

## Ограничения бесплатного тарифа

- Сервисы Render засыпают после простоя, поэтому первый запрос может ждать 30–60 секунд.
- Бесплатная база PostgreSQL имеет ограниченный срок жизни и размер. Для длительной демонстрации базу нужно продлить или заменить.
- Секреты `DATABASE_URL`, `JWT_SECRET` и deploy hook не хранятся в репозитории. `JWT_SECRET` Render генерирует сам, остальные значения задаются в панели.
