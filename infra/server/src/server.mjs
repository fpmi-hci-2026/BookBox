import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const service = {
  name: 'BookBox-Server',
  version: process.env.APP_VERSION || '0.1.0',
  environment: process.env.NODE_ENV || 'development',
};

const demoBooks = [
  {
    id: '3f2b6c1e-8a4d-4c7e-9b1a-2d5e8f7a6c01',
    title: 'Мастер и Маргарита',
    author: 'Михаил Булгаков',
    price: 24.9,
    currency: 'BYN',
    inStock: true,
  },
  {
    id: '8c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f',
    title: 'Дюна',
    author: 'Фрэнк Герберт',
    price: 31.5,
    currency: 'BYN',
    inStock: false,
  },
];

const startedAt = Date.now();

function sendJson(response, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body, null, 2);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
    ...extraHeaders,
  });
  response.end(payload);
}

function notFound(response, path) {
  sendJson(response, 404, {
    type: 'https://bookbox.example/problems/not-found',
    title: 'Not Found',
    status: 404,
    detail: `Маршрут ${path} не найден`,
  });
}

export function createApp() {
  return createServer((request, response) => {
    const url = new URL(request.url || '/', 'http://localhost');
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      sendJson(
        response,
        405,
        {
          type: 'https://bookbox.example/problems/method-not-allowed',
          title: 'Method Not Allowed',
          status: 405,
          detail: 'Hello World backend поддерживает только GET',
        },
        { allow: 'GET, HEAD' },
      );
      return;
    }

    if (path === '/') {
      sendJson(response, 200, {
        service: service.name,
        message: 'BookBox backend is running',
        version: service.version,
        environment: service.environment,
        endpoints: ['/health', '/api/v1/books'],
      });
      return;
    }

    if (path === '/health') {
      sendJson(response, 200, {
        status: 'ok',
        service: service.name,
        version: service.version,
        uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
      });
      return;
    }

    if (path === '/api/v1/books') {
      sendJson(response, 200, {
        items: demoBooks,
        total: demoBooks.length,
        page: 1,
        pageSize: 20,
      });
      return;
    }

    const bookMatch = path.match(/^\/api\/v1\/books\/([^/]+)$/);
    if (bookMatch) {
      const book = demoBooks.find((item) => item.id === bookMatch[1]);
      if (!book) {
        notFound(response, path);
        return;
      }
      sendJson(response, 200, book);
      return;
    }

    notFound(response, path);
  });
}

export function startServer({ port = Number(process.env.PORT || 3000), host = '0.0.0.0' } = {}) {
  const server = createApp();
  server.listen(port, host, () => {
    const address = server.address();
    const actualPort = typeof address === 'object' && address ? address.port : port;
    console.log(`BookBox-Server listening on http://${host}:${actualPort}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));

  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
