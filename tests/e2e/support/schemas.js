import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const ajv = new Ajv({ allErrors: true, strict: false });
addFormats(ajv);

const nullableString = { type: ['string', 'null'] };
const dateTime = { type: 'string', format: 'date-time' };

const problem = {
  type: 'object',
  required: ['type', 'title', 'status', 'code'],
  properties: {
    type: { type: 'string' },
    title: { type: 'string' },
    status: { type: 'integer' },
    code: { type: 'string' },
    errors: {
      type: 'array',
      items: {
        type: 'object',
        required: ['field', 'message'],
        properties: { field: { type: 'string' }, message: { type: 'string' } },
      },
    },
    unavailableItems: {
      type: 'array',
      items: {
        type: 'object',
        required: ['bookId', 'title', 'requested', 'available'],
        properties: {
          bookId: { type: 'string' },
          title: { type: 'string' },
          requested: { type: 'integer' },
          available: { type: 'integer' },
        },
      },
    },
  },
};

const account = {
  type: 'object',
  required: ['id', 'email', 'displayName', 'roles'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    email: { type: 'string', format: 'email' },
    displayName: { type: 'string' },
    phone: nullableString,
    roles: { type: 'array', items: { type: 'string' } },
    createdAt: dateTime,
    updatedAt: dateTime,
  },
};

const session = {
  type: 'object',
  required: ['accessToken', 'tokenType', 'expiresIn', 'account'],
  properties: {
    accessToken: { type: 'string', minLength: 10 },
    tokenType: { const: 'Bearer' },
    expiresIn: { type: 'integer', minimum: 1 },
    account,
  },
};

const book = {
  type: 'object',
  required: ['id', 'title', 'price', 'stock', 'authors', 'publisher', 'genres', 'rating', 'preorderEnabled', 'archived'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    isbn: nullableString,
    title: { type: 'string' },
    publicationYear: { type: 'integer' },
    price: { type: 'number', minimum: 0 },
    stock: { type: 'integer', minimum: 0 },
    archived: { type: 'boolean' },
    preorderEnabled: { type: 'boolean' },
    coverUrl: nullableString,
    publisher: {
      type: 'object',
      required: ['id', 'name'],
      properties: { id: { type: 'string', format: 'uuid' }, name: { type: 'string' } },
    },
    authors: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name'],
        properties: { id: { type: 'string', format: 'uuid' }, name: { type: 'string' } },
      },
    },
    genres: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name'],
        properties: { id: { type: 'string', format: 'uuid' }, name: { type: 'string' } },
      },
    },
    rating: {
      type: 'object',
      required: ['average', 'count'],
      properties: { average: { type: 'number' }, count: { type: 'integer' } },
    },
  },
};

const bookDetail = {
  ...book,
  required: [...book.required, 'description', 'createdAt'],
  properties: {
    ...book.properties,
    description: { type: 'string' },
    createdAt: dateTime,
  },
};

const booksPage = {
  type: 'object',
  required: ['items', 'page', 'pageSize', 'total'],
  properties: {
    items: { type: 'array', items: book },
    page: { type: 'integer', minimum: 1 },
    pageSize: { type: 'integer', minimum: 1, maximum: 100 },
    total: { type: 'integer', minimum: 0 },
  },
};

const cart = {
  type: 'object',
  required: ['id', 'updatedAt', 'totalQuantity', 'subtotal', 'items'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    updatedAt: dateTime,
    totalQuantity: { type: 'integer', minimum: 0 },
    subtotal: { type: 'number', minimum: 0 },
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: ['book', 'quantity', 'unitPrice', 'lineTotal'],
        properties: {
          book,
          quantity: { type: 'integer', minimum: 1, maximum: 99 },
          unitPrice: { type: 'number', minimum: 0 },
          lineTotal: { type: 'number', minimum: 0 },
        },
      },
    },
  },
};

const order = {
  type: 'object',
  required: ['id', 'status', 'giftWrap', 'total', 'createdAt', 'delivery', 'items'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    status: { type: 'string' },
    giftWrap: { type: 'boolean' },
    total: { type: 'number', minimum: 0 },
    createdAt: dateTime,
    confirmedAt: { type: ['string', 'null'], format: 'date-time' },
    shippedAt: { type: ['string', 'null'], format: 'date-time' },
    delivery: {
      type: 'object',
      required: ['method', 'city', 'street', 'house', 'apartment', 'recipientName'],
      properties: {
        method: { enum: ['courier', 'post', 'pickup'] },
        city: { type: 'string' },
        street: { type: 'string' },
        house: { type: 'string' },
        apartment: nullableString,
        recipientName: { type: 'string' },
      },
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        required: ['bookId', 'title', 'quantity', 'unitPrice', 'lineTotal'],
        properties: {
          bookId: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          quantity: { type: 'integer', minimum: 1 },
          unitPrice: { type: 'number', minimum: 0 },
          lineTotal: { type: 'number', minimum: 0 },
        },
      },
    },
  },
};

const ordersPage = {
  type: 'object',
  required: ['items', 'page', 'pageSize', 'total'],
  properties: {
    items: { type: 'array', items: order },
    page: { type: 'integer', minimum: 1 },
    pageSize: { type: 'integer', minimum: 1 },
    total: { type: 'integer', minimum: 0 },
  },
};

const schemas = {
  problem,
  account,
  session,
  booksPage,
  bookDetail,
  cart,
  order,
  ordersPage,
};

const validators = new Map();
for (const [name, schema] of Object.entries(schemas)) validators.set(name, ajv.compile(schema));

export function validateSchema(schemaName, data) {
  const validate = validators.get(schemaName);
  if (!validate) throw new Error(`Unknown schema: ${schemaName}`);
  const valid = validate(data);
  return { valid, errors: validate.errors || [] };
}
