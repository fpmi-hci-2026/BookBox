import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const baseUrl = (__ENV.LOAD_BASE_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
const rate = Number(__ENV.LOAD_RATE || 5);
const duration = __ENV.LOAD_DURATION || '15s';

const catalogErrors = new Rate('catalog_errors');
const catalogDuration = new Trend('catalog_duration', true);

export const options = {
  scenarios: {
    catalog_smoke: {
      executor: 'constant-arrival-rate',
      rate,
      timeUnit: '1s',
      duration,
      preAllocatedVUs: Math.max(rate * 2, 10),
      maxVUs: Math.max(rate * 4, 20),
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    checks: ['rate>0.99'],
    catalog_errors: ['rate<0.01'],
    catalog_duration: ['p(95)<500'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export default function catalogSmoke() {
  const response = http.get(`${baseUrl}/v1/books?pageSize=5&sort=price_asc`, {
    tags: { endpoint: 'GET /v1/books', name: 'Каталог книг' },
  });
  catalogDuration.add(response.timings.duration);

  let body = null;
  try {
    body = response.json();
  } catch {
    body = null;
  }
  const items = body?.items ?? [];
  const prices = items.map((book) => book.price);
  const ascending = prices.every((price, index) => index === 0 || prices[index - 1] <= price);

  const passed = check(response, {
    'статус 200': (res) => res.status === 200,
    'Content-Type JSON': (res) => (res.headers['Content-Type'] || '').includes('application/json'),
    'есть заголовок X-Total-Count': (res) => Number(res.headers['X-Total-Count']) >= 5,
    'вернулось 5 книг': () => items.length === 5,
    'цены отсортированы по возрастанию': () => ascending,
    'у книг заполнены id, title и price': () => items.every((book) => book.id && book.title && typeof book.price === 'number'),
  });
  catalogErrors.add(!passed);
}

export function handleSummary(data) {
  const target = __ENV.LOAD_SUMMARY_PATH || 'tests/load/k6-summary.json';
  return {
    [target]: JSON.stringify(data, null, 2),
  };
}
