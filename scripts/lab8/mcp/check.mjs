import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createPool } from '../../../BookBox-Server/src/db.js';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL to a disposable PostgreSQL test database.');

async function runServer(script, verify) {
  const client = new Client({ name: 'bookbox-mcp-test', version: '1.0.0' });
  const transport = new StdioClientTransport({ command: process.execPath, args: [script], env: { ...process.env } });
  try {
    await client.connect(transport);
    await verify(client);
  } finally {
    await client.close();
  }
}

await runServer('scripts/lab4/mcp/server.mjs', async (client) => {
  const result = await client.callTool({ name: 'search_books', arguments: { query: 'Булгаков' } });
  assert.ok(result.structuredContent.items.length > 0, 'Lab 4 JSON catalog remains available');
});

const pool = createPool(process.env.DATABASE_URL);
try {
  await runServer('scripts/lab8/mcp/server.mjs', async (client) => {
    const result = await client.callTool({ name: 'search_books', arguments: { query: 'Булгаков', inStockOnly: true } });
    const book = result.structuredContent.items.find((item) => item.title === 'Мастер и Маргарита');
    assert.ok(book, 'Lab 8 search reads the seeded PostgreSQL catalog');
    const { rows } = await pool.query('SELECT price::float8 AS price, stock FROM books WHERE id = $1', [book.id]);
    assert.equal(book.price, rows[0].price);
    assert.equal(book.stock, rows[0].stock);
    const inventory = await client.callTool({ name: 'check_inventory', arguments: { bookId: book.id } });
    assert.equal(inventory.structuredContent.book.stock, rows[0].stock);
    const missing = await client.callTool({ name: 'search_books', arguments: { query: 'несуществующая-книга-12345' } });
    assert.deepEqual(missing.structuredContent.items, []);
  });
} finally {
  await pool.end();
}
console.log('Lab 4 JSON and lab 8 PostgreSQL MCP servers passed.');
