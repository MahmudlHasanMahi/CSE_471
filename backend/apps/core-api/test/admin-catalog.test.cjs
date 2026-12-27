// From backend/: node --test apps/core-api/test/admin-catalog.test.cjs
require('@babel/register').default({
  cache: false,
  ignore: [/[\\/]node_modules[\\/]/, /[\\/]generated[\\/]/],
});
require('reflect-metadata');
const assert = require('node:assert/strict');
const { after, before, beforeEach, test } = require('node:test');
const { Test } = require('@nestjs/testing');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { CatalogModule } = require('../src/catalog/catalog.module');
const { PrismaService } = require('../src/prisma/prisma.service');
const { ProductService } = require('../src/product/product.service');

const base = '/api/admin/catalog';
const secret = 'local-catalog-test-secret';
const productId = 'e6bd8ce6-dc16-46e7-af85-48f00672470e';
const categoryId = '8a9808dc-33f5-4801-9131-c23519dc52c0';
const input = {
  name: 'Rice',
  brand: 'Local',
  barcode: '001234567890',
  categoryId,
  packageQuantity: 1,
  unit: 'kg',
};
const conflict = {
  id: productId,
  name: 'Rice',
  brand: 'Local',
  barcode: input.barcode,
  isActive: false,
};

let app;
let barcodeMatch;
let candidates;
let lastProductList;
let lastProductUpdate;
let lastAssociationList;
let associationProductActive;
const db = {
  $transaction: (run) => run(db),
  $queryRaw: async () => candidates,
  category: { findUnique: async () => ({ id: categoryId }) },
  product: {
    findMany: async (args) => {
      lastProductList = args;
      return [];
    },
    findUnique: async ({ where, select }) => {
      if (where.barcode) return barcodeMatch;
      return select?.isActive
        ? { isActive: associationProductActive }
        : conflict;
    },
    create: async ({ data }) => ({ id: productId, ...data }),
    update: async ({ where, data }) => {
      lastProductUpdate = data;
      return { id: where.id, ...data };
    },
  },
  shop: {
    findUnique: async () => ({ isActive: true }),
    create: async ({ data }) => data,
  },
  shopProduct: {
    findMany: async (args) => {
      lastAssociationList = args;
      return [];
    },
    upsert: async ({ where, create, update }) => {
      assert.deepEqual(where.shopId_productId, create);
      return { id: productId, ...create, ...update };
    },
  },
};

function auth(role) {
  const token = jwt.sign({ sub: productId, type: 'access', role }, secret, {
    issuer: 'auth-service',
  });
  return `Bearer ${token}`;
}

const previousSecret = process.env.JWT_ACCESS_SECRET;
before(async () => {
  process.env.JWT_ACCESS_SECRET = secret;
  const moduleRef = await Test.createTestingModule({ imports: [CatalogModule] })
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
  barcodeMatch = null;
  candidates = [];
  associationProductActive = true;
});

test('catalog requires a valid access token and the admin role', async () => {
  const http = request(app.getHttpServer());
  await http.get(`${base}/products`).expect(401);
  await http
    .get(`${base}/products`)
    .set('Authorization', 'Bearer invalid')
    .expect(401);
  await http
    .get(`${base}/products`)
    .set('Authorization', auth('seller'))
    .expect(403);
  await http
    .get(`${base}/products`)
    .set('Authorization', auth('admin'))
    .expect(200);
  assert.deepEqual(lastProductList.where, { isActive: true });
  await http
    .get(`${base}/products?includeInactive=true`)
    .set('Authorization', auth('admin'))
    .expect(200);
  assert.deepEqual(lastProductList.where, {});
});

test('an inactive barcode match remains a hard conflict with an override', async () => {
  barcodeMatch = conflict;
  const response = await request(app.getHttpServer())
    .post(`${base}/products`)
    .set('Authorization', auth('admin'))
    .send({ ...input, allowDuplicate: true })
    .expect(409);
  assert.equal(response.body.code, 'PRODUCT_BARCODE_CONFLICT');
  assert.equal(response.body.canOverride, false);
  assert.deepEqual(response.body.candidates, [conflict]);
});

test('likely matches require a boolean override and can be reactivated', async () => {
  candidates = [conflict];
  const http = request(app.getHttpServer());
  const authorization = auth('admin');
  const warning = await http
    .post(`${base}/products`)
    .set('Authorization', authorization)
    .send(input)
    .expect(409);
  assert.equal(warning.body.code, 'PRODUCT_DUPLICATE_CANDIDATES');
  assert.equal(warning.body.canOverride, true);
  await http
    .post(`${base}/products`)
    .set('Authorization', authorization)
    .send({ ...input, allowDuplicate: 'true' })
    .expect(400);
  const created = await http
    .post(`${base}/products`)
    .set('Authorization', authorization)
    .send({ ...input, allowDuplicate: true })
    .expect(201);
  assert.equal(created.body.sourcePrice, 0);
  const path = `${base}/products/${productId}`;
  await http.delete(path).set('Authorization', authorization).expect(200);
  assert.deepEqual(lastProductUpdate, { isActive: false });
  await http
    .patch(path)
    .set('Authorization', authorization)
    .send({ isActive: true })
    .expect(200);
  assert.deepEqual(lastProductUpdate, { isActive: true });
});

test('purchase fallback supplies both current package and price fields', async () => {
  const products = new ProductService({
    category: { findFirst: async () => ({ id: categoryId }) },
    product: { findFirst: async () => null, create: async ({ data }) => data },
  });
  const item = {
    name: 'Rice',
    category: 'Grains',
    sizeValue: 0.5,
    sizeUnit: 'kg',
    price: 110,
  };
  const created = await products.resolveForPostItem(item);
  assert.equal(created.packageQuantity, 0.5);
  assert.equal(created.sourcePrice, 110);
  assert.equal(Object.hasOwn(created, 'quantity'), false);
  const unknown = await products.resolveForPostItem({
    ...item,
    sizeValue: 0,
    price: 1e9,
  });
  assert.equal(unknown.packageQuantity, null);
  assert.equal(unknown.sourcePrice, 0);
});

test('shop duplicate warnings can be overridden and ownership comes from the token', async () => {
  const http = request(app.getHttpServer());
  const authorization = auth('admin');
  const shop = {
    name: 'Local market',
    location: 'Dhaka',
    address: 'Market Road',
  };
  candidates = [{ id: categoryId, ...shop, isActive: false }];
  const warning = await http
    .post(`${base}/shops`)
    .set('Authorization', authorization)
    .send(shop)
    .expect(409);
  assert.equal(warning.body.code, 'SHOP_DUPLICATE_CANDIDATES');
  assert.deepEqual(warning.body.candidates, candidates);
  const created = await http
    .post(`${base}/shops`)
    .set('Authorization', authorization)
    .send({ ...shop, allowDuplicate: true })
    .expect(201);
  assert.equal(created.body.createdById, productId);
});

test('association endpoints use the unique pair and filter inactive parents', async () => {
  const http = request(app.getHttpServer());
  const authorization = auth('admin');
  const pair = { shopId: categoryId, productId };
  const path = `${base}/associations`;
  const first = await http
    .post(path)
    .set('Authorization', authorization)
    .send(pair)
    .expect(201);
  const again = await http
    .post(path)
    .set('Authorization', authorization)
    .send(pair)
    .expect(201);
  assert.equal(first.body.id, again.body.id);
  associationProductActive = false;
  await http
    .post(path)
    .set('Authorization', authorization)
    .send(pair)
    .expect(409);
  await http
    .get(`${path}?shopId=${pair.shopId}`)
    .set('Authorization', authorization)
    .expect(200);
  assert.deepEqual(lastAssociationList.where, {
    shopId: pair.shopId,
    isActive: true,
    shop: { isActive: true },
    product: { isActive: true },
  });
});
