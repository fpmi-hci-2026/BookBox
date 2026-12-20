# Матрица трассируемости «требование / user story → тест-кейс → автотест»

Все 24 требования из объёма ЛР № 8–9 имеют автоматизированные или инструментальные проверки. Статус покрытия — 100 %.

| ID | Требование / User Story | Тест-кейсы | Автотесты (файл, проект) | Статус |
|---|---|---|---|---|
| REQ-CAT-01 | Гость ищет книгу по названию, автору, ISBN, фильтрует по цене/жанру/наличию, сортирует и листает страницы | TC-10, TC-11, TC-12, TC-13, TC-14, TC-15, TC-16, TC-17, TC-18 | `catalog.spec.js` (20 тестов), `api.spec.js`: `GET /books`, фильтр `maxPrice=30`, пагинация, некорректные параметры; проекты chromium/firefox/mobile | ✅ |
| REQ-CAT-02 | Из выдачи открывается карточка книги с названием, автором, ценой и наличием | TC-20 | `cart.spec.js`: добавление книги из карточки (открывает `book.page.js`), `accessibility.spec.js`: каталог/вход | ✅ |
| REQ-CAT-03 | Состояния загрузки, пустого списка и ошибки с повтором запроса | TC-12, TC-19 | `catalog.spec.js`: загрузка (`aria-busy`), ошибка сервера и «Повторить запрос», пустой результат | ✅ |
| REQ-AUTH-01 | Регистрация создаёт аккаунт и профиль, повторный email отклоняется | TC-04, TC-05 | `auth.spec.js`: регистрация; повторная регистрация; `api.spec.js`: регистрация 201 и 409 `email_taken` | ✅ |
| REQ-AUTH-02 | Вход, выход, сохранение сессии после перезагрузки | TC-03, TC-07, TC-08 | `auth.spec.js`: вход, неверный/неизвестный пользователь, выход, сессия после reload, авторизованный на `#login`; `api.spec.js`: вход 200 и 401 | ✅ |
| REQ-AUTH-03 | Неавторизованный пользователь перенаправляется на вход; после входа возвращается на исходный маршрут | TC-02, TC-03, TC-09 | `auth.spec.js`: 4 параметризованных теста guard, вход из шапки (D2), возврат на `#cart`; `cart.spec.js`: добавление гостем и вход с `#cart` | ✅ |
| REQ-AUTH-04 | Валидация форм: обязательные поля, email, длина пароля, сообщения и ARIA | TC-06, TC-28 | `auth.spec.js`: 3 теста валидации; `checkout.spec.js`: валидация доставки; `accessibility.spec.js`: ошибки формы связаны с полями; `shop-model.test.mjs` (15 тестов) | ✅ |
| REQ-AUTH-05 | Роли и права: защищённые ресурсы требуют JWT, роль без `buyer` получает 403; чужой заказ — 404 | TC-30 | `api.spec.js`: защищённые эндпоинты, роль без buyer (403), чужие заказы (404); `checkout.spec.js`: чужой заказ по URL; `auth.spec.js`: guard | ✅ |
| REQ-CART-01 | Добавление книги в корзину обновляет счётчик и сообщение; корзина показывает состав и сумму | TC-20 | `cart.spec.js`: добавление, корзина отображает; `api.spec.js`: корзина PUT/subtotal | ✅ |
| REQ-CART-02 | Изменение количества пересчитывает итог; учитываются остаток и границы (disabled на 1 и на stock) | TC-21, TC-22, TC-24 | `cart.spec.js`: увеличение/уменьшение, блокировка на остатке 1; `api.spec.js`: валидация quantity 0/100, D1 (409); `shop-model` | ✅ |
| REQ-CART-03 | Удаление позиции очищает корзину; удаление идемпотентно; корзина сохраняется при reload и изолирована между покупателями | TC-21, TC-23, TC-25 | `cart.spec.js`: удаление, сохранение, изоляция, товар из API; `api.spec.js`: DELETE, D3 (204), изоляция корзин | ✅ |
| REQ-ORD-01 | Оформление заказа: расчёт доставки (курьер/почта/самовывоз), подарочной упаковки и итога | TC-27 | `checkout.spec.js`: сводка заказа, заказ с почтой и упаковкой; pairwise-таблица в `test-cases.md` | ✅ |
| REQ-ORD-02 | Валидация обязательных полей доставки и фокус на первом невалидном поле | TC-28 | `checkout.spec.js`: валидация доставки; `accessibility.spec.js`: ошибки формы; `shop-model.test.mjs` | ✅ |
| REQ-ORD-03 | Успешный заказ очищает корзину, показывает подтверждение/статус/итог и появляется в истории; при нехватке остатка заказ не создаётся, корзина сохраняется | TC-29 | `checkout.spec.js`: успешный заказ, нехватка остатка; `api.spec.js`: заказ 201+Location, `empty_cart` 409, `insufficient_stock` 409, заказ с `courier`/`giftWrap`; `BookBox-Server/test/backend.test.js`: 10 интеграционных тестов | ✅ |
| REQ-ORD-04 | История заказов: список, страницы, фильтр статуса, детали заказа; чужие и некорректные id недоступны | TC-30 | `checkout.spec.js`: карточка заказа, чужой заказ, некорректный id, пустая история; `api.spec.js`: история, пагинация/статус, чужой заказ 404 | ✅ |
| REQ-API-01 | REST API соответствует OpenAPI: коды 200/201/204/400/401/403/404/409/415/422, JSON-схемы, пагинация, фильтры, идемпотентность | TC-13, TC-24, TC-25, TC-29, TC-30 и API-тесты | `api.spec.js` (22 теста, Ajv-схемы), `scripts/lab7/check-api.mjs` (сверка с OpenAPI на PostgreSQL), `BookBox-Server/test/backend.test.js` | ✅ |
| REQ-NFR-01 | Адаптивность: мобильный 375×812 (панель фильтров, нижняя навигация, 2 колонки, без горизонтальной прокрутки) и десктоп 1440×900 (4 колонки, фильтры видны) | TC-10 | `responsive.spec.js` (6 тестов; mobile-chromium и chromium-desktop), `visual.spec.js` (mobile) | ✅ |
| REQ-NFR-02 | Доступность WCAG 2.0/2.1 A/AA на ключевых экранах; skip-link и клавиатурный фокус | TC-06, TC-28 | `accessibility.spec.js` (6 тестов, axe-core); ручные W3C/Lighthouse из ЛР № 8 | ✅ |
| REQ-NFR-03 | Визуальная регрессия ключевых экранов (каталог desktop/mobile, вход, корзина) | — (визуальные проверки) | `visual.spec.js` (4 эталона в `tests/e2e/__screenshots__/`) | ✅ |
| REQ-NFR-04 | Нагрузочный smoke ключевой конечной точки `GET /v1/books` с порогами ошибок и задержек | — (нагрузочный smoke) | `tests/load/books-smoke.js` (k6, 5 итер/с × 15 с, пороги p95 < 500 мс) | ✅ |
| REQ-NFR-05 | CI: запуск на push/PR, Docker Compose, браузеры, отчётность HTML/JUnit/JSON, артефакты падений, ненулевой код при ошибке; статус в README | — (CI) | `.github/workflows/lab9.yml`, `.github/workflows/lab9-demo-failure.yml`, README-бейджи | ✅ |
| REQ-UNIT-01 | Модульные тесты бизнес-логики с покрытием ≥ 60 % | — (юнит-тесты) | `BookBox-Web/test/shop-model.test.mjs` (15 тестов, c8: 100 % по строкам/ветвям/функциям/операторам) | ✅ |
| REQ-MOB-01 | Мобильное приложение: Expo Android/iOS, API-хост, иконка и adaptive icon, сборка после проверок | M-01–M-04, M-06 | `BookBox-Mobile/test/static.test.mjs` (4 теста), `BookBox-Mobile/.github/workflows/ci.yml`, `assets/icon.png`, `assets/adaptive-icon.png` | ✅ |
| REQ-BRAND-01 | Логотип веб-приложения и favicon.ico / favicon.svg | W-56 | `BookBox-Web/public/logo.svg`, `favicon.ico`, `favicon.svg`, `favicon-32x32.png`, `apple-touch-icon.png`; подключены в `index.html`; скриншоты `visual.spec.js` | ✅ |
| REQ-DEF-01 | Обнаруженные дефекты D1–D3 закрыты регрессионными тестами (падали до исправления, зелёные после) | TC-24, TC-25, TC-03 | `api.spec.js` (D1, D3), `auth.spec.js` (D2), `BookBox-Server/test/backend.test.js`; см. [defects.md](defects.md) | ✅ |

## Трассировка API-операций (OpenAPI ЛР № 7 → тесты)

| Операция | Позитивные проверки | Негативные / граничные проверки |
|---|---|---|
| `GET /v1/books` | `api.spec.js`: 20 книг, схема, `X-Total-Count`; `catalog.spec.js`; `books-smoke.js` | `api.spec.js`: 400 на 8 некорректных параметров; `catalog.spec.js`: пустой поиск, ошибка 500 и повтор |
| `GET /v1/books/{id}` | `api.spec.js`: детальная книга, схема; `cart.spec.js`: карточка | `api.spec.js`: неизвестный и некорректный UUID → 404 |
| `GET /v1/genres`, `/publishers` | `api.spec.js`: справочники (5 жанров, 2 издательства) | — |
| `POST /v1/auth/register` | `api.spec.js`: 201, `Location`, нормализация email; `auth.spec.js`: регистрация | `api.spec.js`: 409 `email_taken`, 422 `validation_failed`, 400 битый JSON, 415 не-JSON; `auth.spec.js`: валидация формы |
| `POST /v1/auth/login` | `api.spec.js`: 200, схема сессии; `auth.spec.js`: вход | `api.spec.js`: 401 неверный пароль/неизвестный пользователь, `WWW-Authenticate: Bearer` |
| `GET/PATCH /v1/me` | `api.spec.js`: `GET` с Bearer, `PATCH` имени/телефона, очистка телефона | `api.spec.js`: 401 без/битый токен, 400 пустое тело, 422 пустое имя; `auth.spec.js`: guard и сессия |
| `GET/PUT/DELETE /v1/me/cart…` | `api.spec.js`: чтение, идемпотентный PUT, удаление позиции и всей корзины; `cart.spec.js`: CRUD | `api.spec.js`: 403 без buyer, 422 quantity 0/100, 404 неизвестная книга, D1 (409 `insufficient_stock`), D3 (повторный DELETE 204), 409 `empty_cart`; `cart.spec.js`: границы остатка |
| `POST/GET /v1/me/orders…` | `api.spec.js`: заказ 201+Location, схема, списание остатка, очистка корзины, история и пагинация; `checkout.spec.js`: оформление, история | `api.spec.js`: 422 невалидные данные, 409 `insufficient_stock`, 404 чужой заказ, 400 неверные page/pageSize/status; `checkout.spec.js`: нехватка остатка, чужой и некорректный заказ |
