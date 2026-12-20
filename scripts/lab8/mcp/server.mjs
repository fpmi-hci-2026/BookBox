import { createPool } from '../../../BookBox-Server/src/db.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const bookSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1),
  authors: z.array(z.string().min(1)),
  price: z.number().nonnegative(),
  stock: z.number().int().nonnegative(),
  preorderEnabled: z.boolean(),
});
const pool = createPool(process.env.DATABASE_URL);
const bookColumns = `
  b.id, b.title, b.price::float8 AS price, b.stock, b.preorder_enabled AS "preorderEnabled",
  ARRAY(SELECT a.name FROM book_authors ba JOIN authors a ON a.id = ba.author_id
    WHERE ba.book_id = b.id ORDER BY a.name, a.id) AS authors
`;

async function readCatalog(query = null, inStockOnly = false, bookId = null) {
  const { rows } = await pool.query(`
    SELECT ${bookColumns} FROM books b
    WHERE b.deleted_at IS NULL AND ($1::text IS NULL OR strpos(lower(b.title), lower($1)) > 0 OR EXISTS (
      SELECT 1 FROM book_authors ba JOIN authors a ON a.id = ba.author_id
      WHERE ba.book_id = b.id AND strpos(lower(a.name), lower($1)) > 0
    )) AND (NOT $2::boolean OR b.stock > 0)
      AND ($3::uuid IS NULL OR b.id = $3)
    ORDER BY lower(b.title), b.id
  `, [query, inStockOnly, bookId]);
  return z.array(bookSchema).parse(rows);
}
pool.on('error', () => console.error('Ошибка соединения MCP с PostgreSQL.'));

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
  description: 'Найти карточки BookBox по части названия или имени автора.',
  inputSchema: { query: querySchema, inStockOnly: z.boolean().optional() },
  outputSchema: { items: z.array(bookSchema) },
  annotations: readOnly,
}, async ({ query, inStockOnly }) => {
  const items = await readCatalog(query, inStockOnly ?? false);
  return jsonResult({ items });
});

server.registerTool('check_inventory', {
  description: 'Проверить остаток книги по UUID из результата поиска.',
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
  const [book = null] = await readCatalog(null, false, bookId);
  return jsonResult({ found: book !== null, book, inStock: book ? book.stock > 0 : null });
});

server.registerResource('catalog', catalogUri, {
  title: 'Каталог BookBox',
  mimeType: 'application/json',
}, async (uri) => ({
  contents: [{ uri: uri.href, mimeType: 'application/json', text: JSON.stringify(await readCatalog()) }],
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
        'Найди книгу в каталоге BookBox.',
        `Передай строку ${JSON.stringify(query)} как параметр query инструмента search_books.`,
        'Проверь остаток инструментом check_inventory по UUID из выдачи.',
        'Укажи название, автора, остаток и разрешён ли предзаказ. Если совпадений нет, сообщи об этом.',
      ].join('\n'),
    },
  }],
}));

const transport = new StdioServerTransport();
transport.onclose = () => { void pool.end(); };
await server.connect(transport);
