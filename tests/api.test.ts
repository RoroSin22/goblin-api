import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';

process.env.NODE_ENV = 'test';
const { createApp } = await import('../src/app.ts');
const { prisma } = await import('../src/lib/prisma.ts');

interface List<T> { data: T[]; meta: { total: number; page: number; limit: number; pages: number } }
interface One<T> { data: T }
interface ApiError { error: { status: number; message: string; details?: unknown[] } }
interface Book {
  slug: string;
  numericId: number;
  title: string;
  price: number;
  inStock: number;
  genreSlug: string;
  tags: string[];
}
interface Auth { user: { id: number; role: string }; token: string }

let server: Server;
let base: string;
let adminToken: string;
let userToken: string;

async function call<T>(method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: T; headers: Headers }> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: (text ? JSON.parse(text) : {}) as T };
}

before(async () => {
  await prisma.$queryRaw`SELECT 1`;
  server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.once('listening', r));
  const addr = server.address();
  base = `http://127.0.0.1:${typeof addr === 'object' && addr ? addr.port : 0}`;

  const admin = await call<One<Auth>>('POST', '/api/v1/auth/login', {
    email: process.env.ADMIN_EMAIL ?? 'admin@shop.ru',
    password: process.env.ADMIN_PASSWORD ?? 'admin12345',
  });
  assert.equal(admin.status, 200, 'Seed должен создать администратора');
  adminToken = admin.body.data.token;

  const user = await call<One<Auth>>('POST', '/api/v1/auth/login', { email: 'reader@example.ru', password: 'reader12345' });
  userToken = user.body.data.token;
});

after(async () => {
  await new Promise<void>((r) => server.close(() => r()));
  await prisma.$disconnect();
});

test('GET /health — база доступна', async () => {
  const { status, body } = await call<{ status: string; database: string }>('GET', '/health');
  assert.equal(status, 200);
  assert.equal(body.database, 'ok');
});

test('GET /books — шесть книг из БД', async () => {
  const { body } = await call<List<Book>>('GET', '/api/v1/books');
  assert.equal(body.meta.total, 6);
  assert.equal(body.data.length, 6);
});

test('HEAD /books — X-Total-Count без тела', async () => {
  const res = await fetch(`${base}/api/v1/books`, { method: 'HEAD' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-total-count'), '6');
  assert.equal((await res.text()).length, 0);
});

test('фильтр по жанру и сортировка', async () => {
  const { body } = await call<List<Book>>('GET', '/api/v1/books?genre=classics&sort=price_desc');
  assert.equal(body.data.length, 2);
  assert.equal(body.data[0].slug, 'war-and-peace');
});

test('фильтр по тегу (связь M:N)', async () => {
  const { body } = await call<List<Book>>('GET', '/api/v1/books?tag=gift');
  assert.ok(body.data.every((b) => b.tags.includes('gift')));
});

test('GET /books/:slug и /books/:id дают одну книгу', async () => {
  const bySlug = await call<One<Book>>('GET', '/api/v1/books/onegin');
  assert.equal(bySlug.body.data.price, 400);
  const byId = await call<One<Book>>('GET', '/api/v1/books/4');
  assert.equal(byId.status, 200);
});

test('404 на несуществующую книгу', async () => {
  const { status, body } = await call<ApiError>('GET', '/api/v1/books/dune');
  assert.equal(status, 404);
  assert.equal(body.error.status, 404);
});

test('POST /books без токена — 401', async () => {
  assert.equal((await call('POST', '/api/v1/books', {})).status, 401);
});

test('POST /books под USER — 403', async () => {
  assert.equal((await call('POST', '/api/v1/books', {}, userToken)).status, 403);
});

test('полный CRUD книги под ADMIN', async () => {
  const genre = await call<List<{ id: number }>>('GET', '/api/v1/genres');
  const author = await call<List<{ id: number }>>('GET', '/api/v1/authors');
  const payload = {
    slug: 'test-dune', title: 'Дюна', price: 900, year: 1965, pages: 704,
    inStock: 3, description: 'Пустыня, специя и политика.',
    authorId: author.body.data[0].id, genreId: genre.body.data[0].id, tags: ['gift'],
  };

  const created = await call<One<Book>>('POST', '/api/v1/books', payload, adminToken);
  assert.equal(created.status, 201);

  const replaced = await call<One<Book>>('PUT', '/api/v1/books/test-dune', { ...payload, price: 950 }, adminToken);
  assert.equal(replaced.status, 200);
  assert.equal(replaced.body.data.price, 950);

  const patched = await call<One<Book>>('PATCH', '/api/v1/books/test-dune', { inStock: 10 }, adminToken);
  assert.equal(patched.body.data.price, 950);

  const removed = await call('DELETE', '/api/v1/books/test-dune', undefined, adminToken);
  assert.equal(removed.status, 204);
  assert.equal((await call('GET', '/api/v1/books/test-dune')).status, 404);
});

test('дубликат slug даёт 409', async () => {
  const { status } = await call('POST', '/api/v1/books', {
    slug: 'onegin', title: 'Дубль', price: 1, year: 1833, pages: 1, description: 'x',
    authorId: 1, genreId: 1,
  }, adminToken);
  assert.equal(status, 409);
});

test('заказ: расчёт доставки и списание склада', async () => {
  const before = await call<One<Book>>('GET', '/api/v1/books/onegin');
  const { status, body } = await call<One<{ number: string; subtotal: number; shipping: number; total: number }>>(
      'POST', '/api/v1/orders',
      {
        customer: { name: 'Тест', phone: '+79994511984', email: 'test@example.ru' },
        method: 'delivery', payment: 'card',
        address: 'г. Заселье, ул. Торба-на-Круче, 7',
        items: [{ id: 'onegin', qty: 1 }],
      },
      userToken
  );
  assert.equal(status, 201);
  assert.equal(body.data.subtotal, 400);
  assert.equal(body.data.shipping, 250);
  assert.equal(body.data.total, 650);

  const after = await call<One<Book>>('GET', '/api/v1/books/onegin');
  assert.equal(after.body.data.inStock, before.body.data.inStock - 1);

  const cancel = await call('PUT', `/api/v1/orders/${body.data.number}/status`, { status: 'cancelled' }, adminToken);
  assert.equal(cancel.status, 200);

  const restored = await call<One<Book>>('GET', '/api/v1/books/onegin');
  assert.equal(restored.body.data.inStock, before.body.data.inStock);

  assert.equal((await call('DELETE', `/api/v1/orders/${body.data.number}`, undefined, adminToken)).status, 204);
});

test('пустой заказ — 422', async () => {
  const { status, body } = await call<ApiError>('POST', '/api/v1/orders', {
    customer: { name: 'И', phone: '1', email: 'нет' }, items: [],
  });
  assert.equal(status, 422);
  assert.ok((body.error.details ?? []).length > 0);
});

test('отзыв: создать, изменить, удалить', async () => {
  const book = await call<One<{ numericId: number }>>('GET', '/api/v1/books/1984');
  const created = await call<One<{ id: number }>>('POST', '/api/v1/reviews',
      { bookId: book.body.data.numericId, rating: 4, text: 'Тревожно и точно.' }, adminToken);
  assert.ok(created.status === 201 || created.status === 409);
  console.log('REVIEW CREATE:', created.status, JSON.stringify(created.body));
  if (created.status === 201) {
    const id = created.body.data.id;
    assert.equal((await call('PATCH', `/api/v1/reviews/${id}`, { rating: 5 }, adminToken)).status, 200);
    assert.equal((await call('DELETE', `/api/v1/reviews/${id}`, undefined, adminToken)).status, 204);
  }
});

test('страница about отдаёт контент из БД', async () => {
  const { body } = await call<One<{ content: { howWeWork: unknown[] } }>>('GET', '/api/v1/pages/about');
  assert.equal(body.data.content.howWeWork.length, 3);
});

test('правила доставки читаются и меняются', async () => {
  const read = await call<One<{ freeFrom: number }>>('GET', '/api/v1/shop/shipping');
  assert.equal(read.body.data.freeFrom, 1500);
  const upd = await call('PUT', '/api/v1/settings/shipping', { value: { freeFrom: 2000, cost: 300, dispatchDays: 3 } }, adminToken);
  assert.equal(upd.status, 200);
  await call('PUT', '/api/v1/settings/shipping', { value: { freeFrom: 1500, cost: 250, dispatchDays: 2 } }, adminToken);
});

test('неизвестный маршрут — 404', async () => {
  assert.equal((await call('GET', '/api/v1/nope')).status, 404);
});