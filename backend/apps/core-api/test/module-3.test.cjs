// From backend/: node --test apps/core-api/test/module-3.test.cjs
require('@babel/register').default({
  cache: false,
  ignore: [/[\\/]node_modules[\\/]/, /[\\/]generated[\\/]/],
});
require('reflect-metadata');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { after, before, beforeEach, mock, test } = require('node:test');
const { Test } = require('@nestjs/testing');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { AppModule } = require('../src/app.module');
const { ReceiptService } = require('../src/post/receipt.service');
const { PrismaService } = require('../src/prisma/prisma.service');
const { CheckService } = require('../src/product/check.service');
const { EnrichService } = require('../src/product/enrich.service');

const secret = 'local-module-3-test-secret';
const userId = randomUUID();
const productId = randomUUID();
const routeId = randomUUID();
const shopA = {
  id: randomUUID(),
  name: 'Market A',
  latitude: '23.71',
  longitude: '90.41',
};
const shopB = {
  id: randomUUID(),
  name: 'Market B',
  latitude: '23.72',
  longitude: '90.42',
};
const product = { id: productId, name: 'Rice', variant: 'Miniket', unit: 'kg' };
const start = { latitude: 23.7, longitude: 90.4 };
const plan = { start, shopIds: [shopA.id, shopB.id] };
const geometry = {
  type: 'LineString',
  coordinates: [
    [90.4, 23.7],
    [90.41, 23.71],
    [90.42, 23.72],
  ],
};
const osrmRoute = {
  distance: 1870.5,
  duration: 290.6,
  geometry,
  legs: [
    { distance: 850, duration: 125.3 },
    { distance: 1020.5, duration: 165.3 },
  ],
};
const db = {
  product: { findUnique: mock.fn() },
  shop: { findMany: mock.fn() },
  shoppingRoute: { create: mock.fn() },
};
const previousSecret = process.env.JWT_ACCESS_SECRET;
let app;

before(async () => {
  process.env.JWT_ACCESS_SECRET = secret;
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(db)
    .overrideProvider(ReceiptService)
    .useValue({})
    .overrideProvider(CheckService)
    .useValue({})
    .overrideProvider(EnrichService)
    .useValue({})
    .compile();
  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
});

after(async () => {
  await app?.close();
  if (previousSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
  else process.env.JWT_ACCESS_SECRET = previousSecret;
});

beforeEach(() => {
  for (const method of [
    db.product.findUnique,
    db.shop.findMany,
    db.shoppingRoute.create,
  ]) {
    method.mock.resetCalls();
  }
  db.product.findUnique.mock.mockImplementation(async () => product);
  db.shop.findMany.mock.mockImplementation(async () => []);
  db.shoppingRoute.create.mock.mockImplementation(async () => ({
    id: routeId,
  }));
});

function authorize(httpRequest) {
  const token = jwt.sign(
    { sub: userId, type: 'access', role: 'member' },
    secret,
    { issuer: 'auth-service' },
  );
  return httpRequest.set('Authorization', `Bearer ${token}`);
}

function compare(query = { productId }) {
  return authorize(request(app.getHttpServer()).get('/api/unit-prices')).query(
    query,
  );
}

function planRoute(body = plan) {
  return authorize(request(app.getHttpServer()).post('/api/routes/plan')).send(
    body,
  );
}

function reported(shop, sizeValue, sizeUnit, price) {
  return {
    id: shop.id,
    name: shop.name,
    posts: [
      {
        id: randomUUID(),
        date: new Date('2026-12-03'),
        items: [{ id: randomUUID(), sizeValue, sizeUnit, price }],
      },
    ],
  };
}

test('both Module 3 endpoints require an access token', async () => {
  await request(app.getHttpServer())
    .get('/api/unit-prices')
    .query({ productId })
    .expect(401);
  await request(app.getHttpServer())
    .post('/api/routes/plan')
    .send(plan)
    .expect(401);
  assert.equal(db.product.findUnique.mock.callCount(), 0);
  assert.equal(db.shop.findMany.mock.callCount(), 0);
});

test('compares the latest report for each active shop and picks the lowest price per kg', async () => {
  const a = reported(shopA, '500', 'g', '40.00');
  const b = reported(shopB, '2', 'kg', '130.00');
  db.shop.findMany.mock.mockImplementation(async () => [a, b]);

  const { body } = await compare().expect(200);

  assert.equal(body.product.id, productId);
  assert.equal(body.unit, 'kg');
  assert.deepEqual(
    body.rows.map(({ shop, unitPrice }) => [shop.id, unitPrice]),
    [
      [shopB.id, 65],
      [shopA.id, 80],
    ],
  );
  assert.deepEqual(body.best, body.rows[0]);
  assert.deepEqual(body.items, body.rows);
  assert.equal(body.rows[1].standardUnit, 'kg');
  assert.equal(body.rows[1].reportedPrice, 40);
  assert.equal(body.rows[1].reportedAt, '2026-12-03');
  assert.deepEqual(body.rows[1].reported, {
    postId: a.posts[0].id,
    postItemId: a.posts[0].items[0].id,
    date: '2026-12-03',
    packageQuantity: 500,
    packageUnit: 'g',
    packagePrice: 40,
  });

  const query = db.shop.findMany.mock.calls[0].arguments[0];
  const matchingPost = { items: { some: { productId } } };
  assert.deepEqual(query.where, {
    isActive: true,
    status: 'active',
    OR: [
      { posts: { some: matchingPost } },
      { shopProducts: { some: { productId, isActive: true } } },
    ],
  });
  assert.equal(query.select.posts.take, 1);
  assert.deepEqual(query.select.posts.orderBy, [
    { date: 'desc' },
    { createdAt: 'desc' },
    { id: 'asc' },
  ]);
  assert.deepEqual(query.select.posts.where, matchingPost);
  assert.deepEqual(query.select.posts.select.items.where, { productId });
  assert.deepEqual(query.select.shopProducts.where, { productId, isActive: true });
});

test('supports liters and pieces and excludes incompatible packages and zero sizes', async () => {
  db.product.findUnique.mock.mockImplementation(async () => ({
    ...product,
    unit: 'L',
  }));
  db.shop.findMany.mock.mockImplementation(async () => [
    reported(shopA, 250, 'ml', 25),
    reported(shopB, 1, 'kg', 0),
    reported({ ...shopB, id: randomUUID() }, 0, 'l', 12),
  ]);
  const liters = await compare().expect(200);
  assert.equal(liters.body.best.unitPrice, 100);
  assert.equal(liters.body.unit, 'l');
  assert.deepEqual(
    liters.body.excluded.map(({ reason }) => reason),
    ['INCOMPATIBLE_PACKAGE_UNIT', 'INVALID_PACKAGE_QUANTITY_OR_PRICE'],
  );

  db.product.findUnique.mock.mockImplementation(async () => ({
    ...product,
    unit: 'pcs',
  }));
  db.shop.findMany.mock.mockImplementation(async () => [
    reported(shopA, 12, 'pcs', 60),
  ]);
  const pieces = await compare({
    productId,
    shopId: shopA.id.toUpperCase(),
  }).expect(200);
  assert.equal(pieces.body.best.unitPrice, 5);
  assert.equal(pieces.body.unit, 'pcs');
  assert.deepEqual(db.shop.findMany.mock.calls[1].arguments[0].where, {
    id: shopA.id,
    isActive: true,
    status: 'active',
  });
});

test('reports invalid IDs, missing records and unsupported product units clearly', async () => {
  await compare({}).expect(400);
  await compare({ productId, shopId: 'bad-id' }).expect(400);
  await compare({ productId, shopId: shopA.id }).expect(404);
  db.shop.findMany.mock.mockImplementation(async () => [
    { id: shopA.id, posts: [] },
  ]);
  const empty = await compare({ productId, shopId: shopA.id }).expect(200);
  assert.deepEqual(empty.body.rows, []);
  assert.equal(empty.body.best, null);

  db.product.findUnique.mock.mockImplementation(async () => ({
    ...product,
    unit: 'pack',
  }));
  const unsupported = await compare().expect(400);
  assert.match(unsupported.body.message, /Product unit/);
  db.product.findUnique.mock.mockImplementation(async () => null);
  await compare().expect(404);
});

test('requests GeoJSON in the selected shop order and persists the route and stops together', async (t) => {
  db.shop.findMany.mock.mockImplementation(async () => [shopB, shopA]);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'Ok', routes: [osrmRoute] }),
  );
  const { body } = await planRoute({
    ...plan,
    start: { ...start, address: '  Starting address  ' },
    userId: randomUUID(),
  }).expect(201);

  assert.deepEqual(db.shop.findMany.mock.calls[0].arguments[0].where, {
    isActive: true,
    status: 'active',
    id: { in: plan.shopIds },
  });
  const [rawUrl, options] = fetch.mock.calls[0].arguments;
  const url = new URL(rawUrl);
  assert.ok(
    url.pathname.endsWith(
      '/route/v1/driving/90.400000,23.700000;90.410000,23.710000;90.420000,23.720000',
    ),
  );
  assert.equal(url.searchParams.get('geometries'), 'geojson');
  assert.equal(url.searchParams.get('overview'), 'full');
  assert.ok(options.signal instanceof AbortSignal);

  assert.equal(body.id, routeId);
  assert.equal(body.travelMode, 'driving');
  assert.equal(body.totalDistanceM, osrmRoute.distance);
  assert.equal(body.totalDurationS, osrmRoute.duration);
  assert.deepEqual(body.geometry, geometry);
  assert.deepEqual(
    body.stops.map(({ shop }) => shop.id),
    plan.shopIds,
  );
  assert.equal(body.stops[0].shop.latitude, 23.71);
  const { data } = db.shoppingRoute.create.mock.calls[0].arguments[0];
  assert.equal(data.userId, userId);
  assert.equal(data.startLatitude, start.latitude);
  assert.equal(data.startLongitude, start.longitude);
  assert.equal(data.startAddress, 'Starting address');
  assert.deepEqual(data.geometry, geometry);
  assert.deepEqual(data.stops.create, [
    {
      shopId: shopA.id,
      stopOrder: 1,
      distanceFromPrevM: 850,
      durationFromPrevS: 125.3,
    },
    {
      shopId: shopB.id,
      stopOrder: 2,
      distanceFromPrevM: 1020.5,
      durationFromPrevS: 165.3,
    },
  ]);
});

test('routes each supported travel mode to its configured OSRM dataset', async (t) => {
  db.shop.findMany.mock.mockImplementation(async () => [shopA, shopB]);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'Ok', routes: [osrmRoute] }),
  );
  for (const travelMode of ['walking', 'bicycling']) {
    const name = `OSRM_${travelMode.toUpperCase()}_URL`;
    const previous = process.env[name];
    process.env[name] = `https://${travelMode}.example.test/osrm/`;
    try {
      const result = await planRoute({ ...plan, travelMode }).expect(201);
      assert.equal(result.body.travelMode, travelMode);
      assert.ok(
        fetch.mock.calls
          .at(-1)
          .arguments[0].startsWith(
            `https://${travelMode}.example.test/osrm/route/v1/`,
          ),
      );
    } finally {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    }
  }
});

test('rejects invalid plans, missing shops and missing coordinates before contacting OSRM', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch');
  await planRoute({}).expect(400);
  await planRoute({ ...plan, start: { ...start, latitude: 90.1 } }).expect(400);
  await planRoute({ ...plan, travelMode: 'transit' }).expect(400);
  await planRoute({ ...plan, shopIds: [] }).expect(400);
  await planRoute({ ...plan, shopIds: ['invalid'] }).expect(400);
  await planRoute({
    ...plan,
    shopIds: [shopA.id, shopA.id.toUpperCase()],
  }).expect(400);
  assert.equal(db.shop.findMany.mock.callCount(), 0);

  db.shop.findMany.mock.mockImplementation(async () => [shopA]);
  const missing = await planRoute().expect(404);
  assert.match(missing.body.message, new RegExp(shopB.id));
  db.shop.findMany.mock.mockImplementation(async () => [
    shopA,
    { ...shopB, longitude: null },
  ]);
  const coordinates = await planRoute().expect(400);
  assert.match(coordinates.body.message, /valid coordinates/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(db.shoppingRoute.create.mock.callCount(), 0);
});

test('handles OSRM failures and only writes a validated route', async (t) => {
  db.shop.findMany.mock.mockImplementation(async () => [shopA, shopB]);
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'NoRoute' }, { status: 400 }),
  );
  await planRoute().expect(422);
  fetch.mock.mockImplementation(
    async () => new Response('Unavailable', { status: 503 }),
  );
  await planRoute().expect(502);
  fetch.mock.mockImplementation(async () =>
    Response.json({
      code: 'Ok',
      routes: [{ ...osrmRoute, geometry: 'not geojson' }],
    }),
  );
  await planRoute().expect(502);
  fetch.mock.mockImplementation(async () => {
    throw new TypeError('fetch failed');
  });
  await planRoute().expect(502);
  fetch.mock.mockImplementation(async (_url, { signal }) =>
    signal.throwIfAborted(),
  );
  t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort());
  await planRoute().expect(504);
  assert.equal(db.shoppingRoute.create.mock.callCount(), 0);
});
