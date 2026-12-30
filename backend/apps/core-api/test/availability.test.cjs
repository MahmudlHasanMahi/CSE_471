// From backend/: node --test apps/core-api/test/availability.test.cjs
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
const {
  AvailabilityModule,
} = require('../src/availability/availability.module');
const { PrismaService } = require('../src/prisma/prisma.service');

const base = '/api/availability';
const secret = 'local-availability-test-secret';
const sellerId = randomUUID();
const adminId = randomUUID();
const shopId = randomUUID();
const productId = randomUUID();
const id = randomUUID();
const manage = `${base}/manage`;
const resource = `${manage}/${id}`;

let app;
let association;
let missingProfile;

function matches(row, where) {
  return Object.entries(where).every(([key, value]) =>
    typeof value === 'object' && value !== null
      ? matches(row[key], value)
      : row[key] === value,
  );
}

function project(row, select) {
  return Object.fromEntries(
    Object.entries(select).map(([key, field]) => [
      key,
      field === true ? row[key] : project(row[key], field.select),
    ]),
  );
}

const db = {
  shopProduct: {
    findMany: mock.fn(async ({ where, select }) =>
      association && matches(association, where)
        ? [project(association, select)]
        : [],
    ),
    findUnique: mock.fn(async ({ where, select }) =>
      association && matches(association, where)
        ? project(association, select)
        : null,
    ),
    updateManyAndReturn: mock.fn(async ({ where, data, select }) => {
      if (!association || !matches(association, where)) return [];
      if (missingProfile)
        throw Object.assign(new Error('Missing profile'), { code: 'P2003' });
      Object.assign(association, data);
      return [project(association, select)];
    }),
  },
};

function auth(role, sub = sellerId) {
  return `Bearer ${jwt.sign({ sub, type: 'access', role }, secret, { issuer: 'auth-service' })}`;
}

function http() {
  return request(app.getHttpServer());
}

const previousSecret = process.env.JWT_ACCESS_SECRET;
before(async () => {
  process.env.JWT_ACCESS_SECRET = secret;
  const moduleRef = await Test.createTestingModule({
    imports: [AvailabilityModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db)
    .compile();
  app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  await app.init();
});

after(async () => {
  if (app) await app.close();
  if (previousSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
  else process.env.JWT_ACCESS_SECRET = previousSecret;
});

beforeEach(() => {
  association = {
    id,
    shopId,
    productId,
    isActive: true,
    status: null,
    lastUpdatedAt: null,
    stockQuantity: null,
    updatedById: null,
    shop: {
      id: shopId,
      isActive: true,
      ownerId: sellerId,
      name: 'Local Market',
      location: 'Dhaka',
    },
    product: {
      id: productId,
      isActive: true,
      name: 'Rice',
      brand: null,
      variant: null,
    },
  };
  missingProfile = false;
  for (const method of Object.values(db.shopProduct)) method.mock.resetCalls();
});

test('all routes require authentication and members cannot manage stock', async () => {
  await http().get(base).expect(401);
  await http().get(manage).set('Authorization', 'Bearer invalid').expect(401);
  await http().patch(resource).send({ status: 'in_stock' }).expect(401);
  await http().get(manage).set('Authorization', auth('member')).expect(403);
  await http()
    .patch(resource)
    .set('Authorization', auth('member'))
    .send({ status: 'in_stock' })
    .expect(403);
  assert.equal(db.shopProduct.updateManyAndReturn.mock.callCount(), 0);
});

test('authenticated reads filter by product and shop and preserve unknown stock', async () => {
  const response = await http()
    .get(base)
    .query({ productId: productId.toUpperCase(), shopId })
    .set('Authorization', auth('member'))
    .expect(200);
  assert.equal(response.body.length, 1);
  assert.equal(response.body[0].status, null);
  assert.equal(response.body[0].lastUpdatedAt, null);
  assert.equal(Object.hasOwn(response.body[0], 'updatedById'), false);
  assert.deepEqual(db.shopProduct.findMany.mock.calls[0].arguments[0].where, {
    isActive: true,
    shop: { isActive: true },
    product: { isActive: true },
    productId,
    shopId,
  });
  await http()
    .get(base)
    .query({ productId: 'invalid' })
    .set('Authorization', auth('member'))
    .expect(400);
});

test('both lists and writes exclude inactive associations, shops and products', async () => {
  for (const target of [association, association.shop, association.product]) {
    target.isActive = false;
    await http().get(base).set('Authorization', auth('member')).expect(200, []);
    await http()
      .get(manage)
      .set('Authorization', auth('admin', adminId))
      .expect(200, []);
    await http()
      .patch(resource)
      .set('Authorization', auth('admin', adminId))
      .send({ status: 'in_stock' })
      .expect(404);
    assert.equal(association.lastUpdatedAt, null);
    target.isActive = true;
  }
});

test('seller can list and update only owned shop stock', async () => {
  const authorization = auth('seller');
  const managed = await http()
    .get(manage)
    .set('Authorization', authorization)
    .expect(200);
  assert.equal(managed.body.length, 1);
  const update = await http()
    .patch(resource)
    .set('Authorization', authorization)
    .send({ status: 'low_in_stock', stockQuantity: 3 })
    .expect(200);
  assert.equal(update.body.updatedById, sellerId);
  assert.equal(update.body.stockQuantity, 3);
  assert.equal(update.body.status, 'low_in_stock');
  assert.equal(
    update.body.lastUpdatedAt,
    association.lastUpdatedAt.toISOString(),
  );
  assert.deepEqual(
    db.shopProduct.updateManyAndReturn.mock.calls[0].arguments[0].where,
    {
      id,
      isActive: true,
      shop: { isActive: true, ownerId: sellerId },
      product: { isActive: true },
    },
  );

  for (const ownerId of [randomUUID(), null]) {
    association.shop.ownerId = ownerId;
    await http()
      .get(manage)
      .set('Authorization', authorization)
      .expect(200, []);
    await http()
      .patch(resource)
      .set('Authorization', authorization)
      .send({ status: 'out_of_stock' })
      .expect(403);
    assert.equal(association.status, 'low_in_stock');
  }
  await http()
    .patch(`${manage}/${randomUUID()}`)
    .set('Authorization', authorization)
    .send({ status: 'out_of_stock' })
    .expect(404);
});

test('admin can replace stock for unowned shops and members see the latest observation', async () => {
  association.shop.ownerId = null;
  association.stockQuantity = 15;
  association.status = 'in_stock';
  association.lastUpdatedAt = new Date('2020-01-01');
  const update = await http()
    .patch(resource)
    .set('Authorization', auth('admin', adminId))
    .send({ status: 'out_of_stock' })
    .expect(200);
  assert.equal(update.body.updatedById, adminId);
  assert.equal(update.body.stockQuantity, null);
  assert.ok(new Date(update.body.lastUpdatedAt) > new Date('2020-01-01'));

  const member = await http()
    .get(base)
    .set('Authorization', auth('member'))
    .expect(200);
  assert.equal(member.body[0].status, 'out_of_stock');
  assert.equal(member.body[0].lastUpdatedAt, update.body.lastUpdatedAt);
  assert.equal(Object.hasOwn(member.body[0], 'updatedById'), false);
  const admin = await http()
    .get(manage)
    .set('Authorization', auth('admin', adminId))
    .expect(200);
  assert.equal(admin.body[0].updatedById, adminId);
});

test('rejects invalid observations and takes updater and time only from the server', async () => {
  const invalidBodies = [
    {},
    { status: 'unknown' },
    { status: 'out_of_stock', stockQuantity: 13 },
    { status: 'in_stock', stockQuantity: 0 },
    { status: 'low_in_stock', stockQuantity: 0 },
    { status: ['in_stock'] },
    ...[-1, 1.5, '3', 2_147_483_648].map((stockQuantity) => ({
      status: 'in_stock',
      stockQuantity,
    })),
    { status: 'in_stock', updatedById: adminId },
    { status: 'in_stock', lastUpdatedAt: '2020-01-01' },
  ];
  for (const body of invalidBodies) {
    await http()
      .patch(resource)
      .set('Authorization', auth('seller'))
      .send(body)
      .expect(400);
  }
  assert.equal(db.shopProduct.updateManyAndReturn.mock.callCount(), 0);
  const update = await http()
    .patch(resource)
    .set('Authorization', auth('seller'))
    .send({ status: 'out_of_stock', stockQuantity: 0 })
    .expect(200);
  assert.equal(update.body.stockQuantity, 0);
});

test('reports missing Core profiles as a conflict without saving stock', async () => {
  missingProfile = true;
  await http()
    .patch(resource)
    .set('Authorization', auth('seller'))
    .send({ status: 'in_stock' })
    .expect(409);
  assert.equal(association.status, null);
});
