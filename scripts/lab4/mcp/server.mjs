import { readFile } from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const bookSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1),
  authors: z.array(z.string().min(1)).min(1),
  stock: z.number().int().nonnegative(),
  preorderEnabled: z.boolean(),
});
const catalog = z.array(bookSchema).parse(
  JSON.parse(await readFile(new URL('./catalog.json', import.meta.url), 'utf8')),
);
const server = new McpServer({ name: 'bookbox-catalog', version: '1.0.0' });
const catalogUri = 'bookbox://catalog/books';
const querySchema = z.string().trim().min(1).max(120);
const readOnly = { readOnlyHint: true, openWorldHint: false };

function jsonResult(value) {
  return {
    structuredContent: value,
    content: [{ type: 'text', text: JSON.stringify(value) }],
  };
}

server.registerTool('search_books', {
  description: 'Найти учебные карточки BookBox по части названия или имени автора.',
  inputSchema: { query: querySchema, inStockOnly: z.boolean().optional() },
  outputSchema: { items: z.array(bookSchema) },
  annotations: readOnly,
}, async ({ query, inStockOnly }) => {
  const term = query.toLocaleLowerCase('ru');
  const items = catalog.filter((book) =>
    (!inStockOnly || book.stock > 0) &&
    [book.title, ...book.authors].some((value) => value.toLocaleLowerCase('ru').includes(term)),
  );
  return jsonResult({ items });
});

server.registerTool('check_inventory', {
  description: 'Проверить остаток учебной книги по UUID из результата поиска.',
  inputSchema: { bookId: z.uuid() },
  outputSchema: {
    found: z.boolean(),
    book: bookSchema.nullable(),
    inStock: z.union([
      z.boolean().describe('Остаток больше нуля.'),
      z.null().describe('Книга не найдена.'),
    ]),
  },
  annotations: readOnly,
}, async ({ bookId }) => {
  const book = catalog.find(({ id }) => id === bookId.toLowerCase()) ?? null;
  return jsonResult({ found: book !== null, book, inStock: book ? book.stock > 0 : null });
});

server.registerResource('catalog', catalogUri, {
  title: 'Учебный каталог BookBox',
  mimeType: 'application/json',
}, async (uri) => ({
  contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(catalog) }],
}));

server.registerPrompt('find_available_book', {
  description: 'Подготовить запрос ассистенту для поиска книги и проверки наличия.',
  argsSchema: { query: querySchema },
}, async ({ query }) => ({
  messages: [{
    role: 'user',
    content: {
      type: 'text',
      text: [
        'Найди книгу в учебном каталоге BookBox.',
        `Передай строку ${JSON.stringify(query)} как параметр query инструмента search_books.`,
        'Проверь остаток инструментом check_inventory по UUID из выдачи.',
        'Укажи название, автора, остаток и разрешён ли предзаказ. Если совпадений нет, сообщи об этом.',
      ].join('\n'),
    },
  }],
}));

await server.connect(new StdioServerTransport());
