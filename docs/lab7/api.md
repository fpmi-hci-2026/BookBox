# BookBox API. Запуск и проверка запросов

## Адрес и форматы

Локальный API использует базовый адрес `http://127.0.0.1:3000/v1`. Маршруты ниже указаны относительно него. Для запуска примените миграции и загрузите учебные данные по инструкции в `BookBox-Server/README.md`. Служебный запрос `GET /health` доступен по адресу `http://127.0.0.1:3000/health`.

| Область | Основные операции | Что вернёт сервер |
|---|---|---|
| Каталог | `GET /books`, `GET /books/{bookId}`, `GET /genres`, `GET /publishers` | `200` с книгами и справочниками. `GET /books` возвращает `items`, `page`, `pageSize`, `total` и заголовок `X-Total-Count`. |
| Аккаунт | `POST /auth/register`, `POST /auth/login`, `GET /me`, `PATCH /me` | Регистрация возвращает `201` и `Location`. Вход возвращает `200`. Регистрация и вход выдают Bearer JWT на 3600 секунд. |
| Корзина | `GET /me/cart`, `PUT /me/cart/items/{bookId}`, `DELETE /me/cart/items/{bookId}`, `DELETE /me/cart` | Просмотр и установка количества возвращают `200` с корзиной. Удаление возвращает `204` без тела. |
| Заказы | `POST /me/orders`, `GET /me/orders`, `GET /me/orders/{orderId}` | Создание возвращает `201`, `Location` и заказ со статусом `pending_payment`. Список и детали возвращают `200` только для заказов владельца токена. |

Для `/me` и вложенных маршрутов передавайте `Authorization: Bearer <JWT>`. Для корзины и заказов требуется роль `buyer`. Запросы с телом используют `Content-Type: application/json`, кодировку UTF-8 и ограничение 16 КиБ. Денежные значения указаны в BYN, даты и время передаются в UTC. [Спецификация OpenAPI 3.0.3](openapi.yaml)

## От каталога до заказа

Выполните команды в Bash или Zsh после запуска сервера. Потребуются `curl`, `jq` и Node.js. Каждый прогон создаёт отдельный учебный аккаунт и резервирует одну книгу из каталога.

```bash
set -euo pipefail
BASE_URL="${BASE_URL:-http://127.0.0.1:3000/v1}"
EMAIL="bookbox-$(node -p 'require("node:crypto").randomUUID()')@example.test"
PASSWORD='bookbox-demo-42'

BOOK_ID=$(curl -fsS --get "$BASE_URL/books" \
  --data-urlencode 'maxPrice=30' --data-urlencode 'inStock=true' \
  --data-urlencode 'sort=price_asc' | jq -er '.items[0].id')

curl -fsS "$BASE_URL/auth/register" \
  -H 'Content-Type: application/json' \
  --data "$(jq -nc --arg email "$EMAIL" --arg password "$PASSWORD" \
    '{email:$email,password:$password,displayName:"Анна"}')" >/dev/null

TOKEN=$(curl -fsS "$BASE_URL/auth/login" \
  -H 'Content-Type: application/json' \
  --data "$(jq -nc --arg email "$EMAIL" --arg password "$PASSWORD" \
    '{email:$email,password:$password}')" | jq -er '.accessToken')

curl -fsS -X PUT "$BASE_URL/me/cart/items/$BOOK_ID" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data '{"quantity":1}' | jq '{totalQuantity,subtotal}'

ORDER_BODY='{"delivery":{"method":"courier","city":"Минск","street":"Книжная","house":"12","recipientName":"Анна"},"giftWrap":true}'
ORDER_ID=$(curl -fsS "$BASE_URL/me/orders" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data "$ORDER_BODY" | jq -er '.id')

curl -fsS "$BASE_URL/me/orders/$ORDER_ID" \
  -H "Authorization: Bearer $TOKEN" | jq '{id,status,total,items}'
curl -fsS --get "$BASE_URL/me/orders" --data-urlencode 'status=pending_payment' \
  -H "Authorization: Bearer $TOKEN" | jq -e --arg id "$ORDER_ID" '.items[] | select(.id == $id) | {id,status}'
```

При первом прогоне на свежих учебных данных выбирается «1984». Книга стоит 21,50 BYN. С курьерской доставкой и упаковкой итоговая сумма равна 29,50 BYN. Созданный заказ доступен по своему идентификатору и отображается в истории.

## Ошибки

Ошибки используют `application/problem+json`. Поля `status` и `code` подходят для программной обработки, а при ошибках ввода `errors` содержит поля с пояснениями.

| Запрос или условие | Код HTTP | Код проблемы |
|---|---|---|
| Некорректный параметр каталога или повреждённый JSON | `400` | `bad_request` |
| Запрос профиля без JWT или вход с неверным паролем | `401` | `unauthorized` |
| Доступ к корзине или заказам без роли `buyer` | `403` | `forbidden` |
| Неизвестная книга, отсутствующая позиция корзины или заказ другого покупателя | `404` | `not_found` |
| Повторная регистрация с тем же email | `409` | `email_taken` |
| Оформление заказа с пустой корзиной | `409` | `empty_cart` |
| Оформление заказа при нехватке товара | `409` | `insufficient_stock` |
| Слишком большое тело запроса | `413` | `payload_too_large` |
| Формат или кодировка тела запроса не поддерживаются | `415` | `unsupported_media_type` |
| Количество меньше 1 или больше 99 | `422` | `validation_failed` |

Проверки после успешного оформления используют переменные из предыдущего блока. Сначала сервер возвращает `404` для неизвестной книги, затем `422` для нулевого количества и `409` для пустой корзины. Если добавить недоступную «Дюну», заказ вернёт `409` и массив `unavailableItems`. В корзине останется добавленная позиция.

```bash
curl -sS -i --write-out '\n' "$BASE_URL/books/40000000-0000-4000-8000-000000000099"
curl -sS -i --write-out '\n' -X PUT "$BASE_URL/me/cart/items/$BOOK_ID" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data '{"quantity":0}'
curl -sS -i --write-out '\n' "$BASE_URL/me/orders" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data "$ORDER_BODY"

DUNE='40000000-0000-4000-8000-000000000002'
curl -fsS -X PUT "$BASE_URL/me/cart/items/$DUNE" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data '{"quantity":1}' >/dev/null
curl -sS -i --write-out '\n' "$BASE_URL/me/orders" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data "$ORDER_BODY"
curl -fsS "$BASE_URL/me/cart" -H "Authorization: Bearer $TOKEN" | jq '.items[].book.title'
```

## Автоматическая сверка

Из корня `BookBox` установите зависимости и проверьте структуру OpenAPI и примеры.

```bash
npm ci
npm run test:api:live -- --spec-only
```

Для проверки работающего API задайте URL отдельной тестовой базы PostgreSQL. Роль БД должна иметь право создавать схему. Команда сама создаёт временную схему, запускает Express на локальном порту, отправляет запросы и удаляет временную схему после проверки.

```bash
npm --prefix BookBox-Server ci
TEST_DATABASE_URL=postgresql://bookbox:local-bookbox@127.0.0.1:5432/bookbox_test npm run test:api:live
```

Проверка сопоставляет с OpenAPI успешные ответы всех 15 операций и ожидаемые ошибки. Сверяются HTTP-статусы, тип содержимого, заголовки и структура JSON.
