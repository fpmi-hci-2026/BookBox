# ЛР4, задание 5. MCP-сервер BookBox

MVP позволяет ассистенту найти книгу по названию или автору, проверить остаток и сообщить, доступен ли предзаказ. Это часть сценариев UC-01 и UC-02 из [реестра требований](../requirements.md). Подключение использует stdio: клиент запускает Node.js, а сервер читает локальный JSON-каталог и возвращает результат по MCP.

## Модель данных и интерфейсы

В каталоге три учебные записи. У книги есть UUID, название, авторы, количество экземпляров и признак возможности предзаказа. Наличие вычисляется по остатку. У отсутствующей в каталоге книги возвращается `found: false`, а поля `book` и `inStock` имеют значение `null`.

| Возможность MCP | Имя | Вход и результат |
|---|---|---|
| Tool | `search_books` | `query` — строка от 1 до 120 символов после удаления крайних пробелов. Необязательный `inStockOnly` — boolean. Возвращает `items`, при отсутствии совпадений — пустой массив |
| Tool | `check_inventory` | `bookId` — UUID. Возвращает `found`, карточку `book` и `inStock` |
| Resource | `bookbox://catalog/books` | Учебный каталог в JSON |
| Prompt | `find_available_book` | Аргумент `query`. Шаблон предлагает сначала найти книгу, затем взять UUID из выдачи и проверить остаток |

JSON-схемы инструментов формируются SDK из описаний Zod. Валидация отклоняет пустой поисковый запрос и UUID неверного формата. Оба инструмента только читают данные. Для запуска достаточно учебного JSON и Node.js.

## Запуск и демонстрация

Из корня репозитория в Node.js 24:

```bash
npm ci
npx --yes @modelcontextprotocol/inspector@2.13.0 node scripts/lab4/mcp/server.mjs
```

В Inspector нажмите **Connect**. В разделе **Tools** вызовите `search_books` с запросом «Булгаков» и `inStockOnly: true`. Из результата возьмите `id` и передайте его в `check_inventory`. Для проверки схемы передайте `bookId: invalid`. В разделе **Resources** откройте каталог, в **Prompts** запросите `find_available_book` с аргументом «Мастер и Маргарита».

Примеры запросов от пользователя:

- «Какие книги Михаила Булгакова сейчас есть в наличии?»
- «Проверь, сколько экземпляров “Мастера и Маргариты” осталось».
- «Можно ли предзаказать “Дюну”?»

## Результаты проверки

Демонстрация выполнена в MCP Inspector 2.13.0 по stdio. Из корня репозитория можно повторить её через CLI:

```bash
inspect() {
  npx --yes @modelcontextprotocol/inspector@2.13.0 --cli node scripts/lab4/mcp/server.mjs "$@"
}
inspect --method tools/list --strict
inspect --method tools/call --tool-name search_books --tool-arg 'query=Булгаков' 'inStockOnly=true'
inspect --method tools/call --tool-name check_inventory --tool-arg 'bookId=3f2b6c1e-8a4d-4c7e-9b1a-2d5e8f7a6c01'
inspect --method tools/call --tool-name check_inventory --tool-arg 'bookId=invalid'
inspect --method resources/read --uri 'bookbox://catalog/books'
inspect --method prompts/get --prompt-name find_available_book --prompt-args 'query=Мастер и Маргарита'
```

| Проверка | Фактический результат |
|---|---|
| Строгая проверка схем | Два инструмента, 0 ошибок и 0 предупреждений |
| Поиск «Булгаков» с фильтром наличия | Две книги. UUID «Мастера и Маргариты» передан в проверку остатка |
| Проверка остатков | «Мастер и Маргарита» — 12 экземпляров. «Дюна» — 0 экземпляров, предзаказ доступен. Для неизвестного UUID — `found: false`, `book: null`, `inStock: null` |
| Неверный UUID | `isError: true`, ошибка валидации `-32602` у поля `bookId` и ожидаемый код выхода Inspector 5 |
| Чтение ресурса | Три книги, MIME-тип `application/json` |
| Получение промпта | Аргумент «Мастер и Маргарита» попал в шаблон с указанием передать UUID из выдачи в инструмент проверки остатка |

Предупреждение о переносимости относилось к массиву типов `["boolean","null"]` у `inStock`. Значения для найденной и неизвестной книги описаны отдельными ветками `anyOf`. Поведение сохранилось, а повторная строгая проверка прошла без предупреждений. [Протокол Inspector с фактическими ответами](inspector-results.json).

Исходники доступны в ветке `lab4`: [сервер](https://github.com/fpmi-hci-2026/BookBox/blob/lab4/scripts/lab4/mcp/server.mjs) и [учебный каталог](https://github.com/fpmi-hci-2026/BookBox/blob/lab4/scripts/lab4/mcp/catalog.json).

Реализация использует [официальный MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk/tree/v1.x). Демонстрация использует [MCP Inspector](https://github.com/modelcontextprotocol/inspector).
