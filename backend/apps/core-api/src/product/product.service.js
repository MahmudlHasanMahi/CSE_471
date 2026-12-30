import {
  BadRequestException,
  Dependencies,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const DEFAULT_THRESHOLD = 0.3;

const DEFAULT_LIMIT = 24;
const MAX_LIMIT = 100;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USER_PRODUCT_SOURCE = 'customer';
const MAX_SOURCE_PRICE = 99999999.99;
const SORT_OPTIONS = {
  name: { name: 'asc' },
  price_asc: { sourcePrice: 'asc' },
  price_desc: { sourcePrice: 'desc' },
  newest: { createdAt: 'desc' },
};
const DAY_MS = 24 * 60 * 60 * 1000;
const PRICE_HISTORY_PERIODS = {
  '30D': { days: 30, bucketDays: 3 },
  '90D': { days: 90, bucketDays: 7 },
  '6M': { days: 180, bucketDays: 14 },
  '1Y': { days: 365, bucketDays: 30 },
};
const DEFAULT_PRICE_HISTORY_PERIOD = '90D';

// Query string values arrive as strings (or arrays if a key is repeated).
const toText = (value) => (typeof value === 'string' ? value.trim() : '');

const toPositiveInt = (value, fallback) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
};

const toPrice = (value) => {
  const text = toText(value);
  const number = Number(text);
  return text && Number.isFinite(number) && number >= 0 ? number : undefined;
};

@Injectable()
@Dependencies(PrismaService)
export class ProductService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  // ---- Purchase posts ----------------------------------------------------

  async resolveForPostItem(item = {}) {
    const productId =
      typeof item.productId === 'string' ? item.productId.trim() : '';

    if (productId) {
      if (!UUID_PATTERN.test(productId)) {
        throw new BadRequestException('A valid productId is required');
      }

      const existing = await this.prisma.product.findUnique({
        where: { id: productId },
      });
      if (existing?.isActive) return existing;
    }

    const existingUserProduct = await this.prisma.product.findFirst({
      where: {
        name: { equals: String(item.name ?? '').trim(), mode: 'insensitive' },
        source: USER_PRODUCT_SOURCE,
        isActive: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    if (existingUserProduct) return existingUserProduct;

    const categoryId = await this.resolveCategoryId(item.category);
    const { sizeValue, price } = item;

    return this.prisma.product.create({
      data: {
        categoryId,
        name: String(item.name ?? '').trim(),
        brand: null,
        description: null,
        imageUrl: null,
        packageQuantity:
          Number.isFinite(sizeValue) &&
          sizeValue >= 0.001 &&
          sizeValue <= 9999999.999
            ? sizeValue
            : null,
        unit: item.sizeUnit || 'pcs',
        tags: [],
        source: USER_PRODUCT_SOURCE,
        sourcePrice:
          Number.isFinite(price) && price >= 0 && price <= MAX_SOURCE_PRICE
            ? price
            : 0,
      },
    });
  }

  async resolveCategoryId(name) {
    const categoryName = String(name ?? '').trim();
    const existing = await this.prisma.category.findFirst({
      where: { name: { equals: categoryName, mode: 'insensitive' } },
    });
    if (existing) return existing.id;

    const baseSlug =
      categoryName
        .toLowerCase()
        .replace(/&/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'category';

    let slug = baseSlug;
    let suffix = 2;
    while (await this.prisma.category.findUnique({ where: { slug } })) {
      slug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const created = await this.prisma.category.create({
      data: {
        name: categoryName,
        slug,
        createdByAi: false,
      },
    });
    return created.id;
  }

  // ---- Public catalog (browse and filter only, no text search) -----------

  async list(params = {}) {
    const page = toPositiveInt(params.page, 1);
    const limit = Math.min(
      toPositiveInt(params.limit, DEFAULT_LIMIT),
      MAX_LIMIT,
    );
    const categoryId = toText(params.categoryId);
    const idsText = toText(params.ids);
    const brand = toText(params.brand);
    const source = toText(params.source);
    const minPrice = toPrice(params.minPrice);
    const maxPrice = toPrice(params.maxPrice);
    const sort = Object.hasOwn(SORT_OPTIONS, params.sort)
      ? params.sort
      : 'name';

    const where = { isActive: true };

    // Matches the category itself and its direct subcategories.
    if (UUID_PATTERN.test(categoryId)) {
      where.category = { OR: [{ id: categoryId }, { parentId: categoryId }] };
    }
    // Limits the list to specific products, e.g. the ids returned by search-by-tag.
    // A value with no valid ids gives an empty list, never "everything".
    if (idsText) {
      const ids = idsText
        .split(',')
        .map((id) => id.trim())
        .filter((id) => UUID_PATTERN.test(id))
        .slice(0, MAX_LIMIT);
      where.id = { in: ids };
    }
    if (brand) where.brand = { equals: brand, mode: 'insensitive' };
    if (source) where.source = source;
    if (minPrice !== undefined || maxPrice !== undefined) {
      where.sourcePrice = { gte: minPrice, lte: maxPrice };
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        // id breaks ties so items don't move between pages
        orderBy: [SORT_OPTIONS[sort], { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          brand: true,
          imageUrl: true,
          unit: true,
          sourcePrice: true,
          category: { select: { id: true, name: true } },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    // Prisma returns Decimal objects, which would reach the frontend as strings.
    const items = rows.map(({ sourcePrice, ...product }) => ({
      ...product,
      price: Number(sourcePrice),
    }));

    return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  // One product, for the product page
  async findOne(id) {
    if (!UUID_PATTERN.test(id)) {
      throw new BadRequestException('A valid product id is required');
    }
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        brand: true,
        description: true,
        imageUrl: true,
        unit: true,
        category: { select: { id: true, name: true } },
      },
    });
    if (!product) throw new NotFoundException(`Product ${id} not found`);
    return product;
  }

  // Lowest and highest price from the 10 latest purchase posts, across all shops
  async findPriceRange(id) {
    if (!UUID_PATTERN.test(id)) {
      throw new BadRequestException('A valid product id is required');
    }

    const product = await this.prisma.product.findUnique({
      where: { id },
      select: { sourcePrice: true },
    });
    if (!product) throw new NotFoundException(`Product ${id} not found`);

    // 1. The 10 latest posts that contain this product
    const posts = await this.prisma.post.findMany({
      where: { items: { some: { productId: id } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 10,
      select: {
        items: { where: { productId: id }, select: { price: true } },
      },
    });

    // 2. One flat list of this product's prices
    const prices = posts.flatMap((post) =>
      post.items.map((item) => Number(item.price)),
    );

    // 3. No purchases yet: use the source price
    if (prices.length === 0) prices.push(Number(product.sourcePrice));

    return { minPrice: Math.min(...prices), maxPrice: Math.max(...prices) };
  }

  // Purchase-post prices for one product over the selected period.
  async findPriceHistory(id, periodKey = DEFAULT_PRICE_HISTORY_PERIOD) {
    if (!UUID_PATTERN.test(id)) {
      throw new BadRequestException('A valid product id is required');
    }

    const requested = toText(periodKey).toUpperCase();
    const key = requested || DEFAULT_PRICE_HISTORY_PERIOD;
    const period = PRICE_HISTORY_PERIODS[key];
    if (!period) {
      throw new BadRequestException(
        'period must be one of 30D, 90D, 6M, 1Y',
      );
    }

    const product = await this.prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        brand: true,
        unit: true,
        isActive: true,
        category: { select: { id: true, name: true } },
      },
    });
    if (!product?.isActive) {
      throw new NotFoundException('Active product not found');
    }

    const now = new Date();
    const to = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const from = new Date(to.getTime() - period.days * DAY_MS);

    const matchingItem = { productId: id };
    const posts = await this.prisma.post.findMany({
      where: {
        date: { gte: from, lte: to },
        items: { some: matchingItem },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        date: true,
        shop: { select: { id: true, name: true, location: true } },
        items: {
          where: matchingItem,
          orderBy: { id: 'asc' },
          select: {
            id: true,
            price: true,
            qty: true,
            sizeValue: true,
            sizeUnit: true,
            total: true,
          },
        },
      },
    });

    const records = posts.flatMap((post) =>
      post.items.map((item) => ({
        id: item.id,
        postId: post.id,
        date: post.date.toISOString().slice(0, 10),
        price: Number(item.price),
        quantity: Number(item.qty),
        packageQuantity: Number(item.sizeValue),
        packageUnit: item.sizeUnit,
        total: Number(item.total),
        shop: post.shop,
      })),
    );

    return {
      product: {
        id: product.id,
        name: product.name,
        brand: product.brand,
        unit: product.unit,
        category: product.category,
      },
      period: {
        key,
        days: period.days,
        bucketDays: period.bucketDays,
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
      },
      records,
    };
  }

  // Shops that currently list one product, in-stock and cheapest first.
  async findShops(id) {
    if (!UUID_PATTERN.test(id)) {
      throw new BadRequestException('A valid product id is required');
    }

    const product = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, sourcePrice: true },
    });
    if (!product) throw new NotFoundException(`Product ${id} not found`);

    const sourcePrice = Number(product.sourcePrice);
    const listings = await this.prisma.shopProduct.findMany({
      where: {
        productId: id,
        isActive: true,
        shop: {
          isActive: true,
          status: { notIn: ['closed', 'hidden'] },
        },
      },
      select: {
        price: true,
        inStock: true,
        stockQty: true,
        updatedAt: true,
        shop: {
          select: {
            id: true,
            name: true,
            shopType: true,
            status: true,
            isVerified: true,
            location: true,
            address: true,
            phone: true,
            category: true,
          },
        },
      },
    });

    return listings
      .map(({ price, inStock, stockQty, updatedAt, shop }) => ({
        id: shop.id,
        name: shop.name,
        shopType: shop.shopType,
        status: shop.status,
        isVerified: shop.isVerified,
        location: shop.location,
        address: shop.address,
        phone: shop.phone,
        category: shop.category,
        price: price == null ? sourcePrice : Number(price),
        sourcePrice,
        inStock,
        stockQty: stockQty == null ? null : Number(stockQty),
        lastUpdatedAt: updatedAt,
      }))
      .sort(
        (a, b) =>
          Number(b.inStock) - Number(a.inStock) ||
          a.price - b.price ||
          a.name.localeCompare(b.name),
      );
  }

  // Top-level categories with product counts, including direct subcategories
  // (the same scope as the categoryId filter in list()).
  async listCategories() {
    const categories = await this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        parentId: true,
        _count: { select: { products: true } },
      },
    });
    const sum = (rows) =>
      rows.reduce((total, row) => total + row._count.products, 0);

    const items = categories
      .filter((category) => !category.parentId)
      .map(({ id, name }) => ({
        id,
        name,
        count: sum(categories.filter((c) => c.id === id || c.parentId === id)),
      }));

    return { items, total: sum(categories) };
  }

  // ---- Search ------------------------------------------------------------

  async searchByTag(query, { limit = 10, threshold = DEFAULT_THRESHOLD } = {}) {
    const rows = await this.prisma.$queryRaw`
    SELECT
      p.id,
      concat_ws(' - ', p.brand, p.name) AS label,
      MAX(similarity(t.tag, ${query}))::float8 AS score
    FROM products p
    CROSS JOIN LATERAL unnest(p.tags) AS t(tag)
    WHERE similarity(t.tag, ${query}) >= ${threshold}
    GROUP BY p.id
    ORDER BY score DESC
    LIMIT ${limit}
  `;
    return rows; // [{ id, label, score }, ...]
  }

  async searchBestMatch(terms, { minAvg } = {}) {
    const rows = await this.prisma.$queryRaw`
    WITH terms AS (
      SELECT unnest(${terms}::text[]) AS term
    ),
    term_scores AS (
      SELECT DISTINCT ON (p.id, terms.term)
        p.id,
        terms.term,
        t.tag,
        word_similarity(terms.term, lower(t.tag))::float8 AS sim
      FROM products p
      CROSS JOIN terms
      CROSS JOIN LATERAL unnest(p.tags) AS t(tag)
      ORDER BY p.id, terms.term, sim DESC
    )
    SELECT
      p.id,
      concat_ws(' - ', p.brand, p.name) AS label,
      AVG(ts.sim)::float8 AS avg_similarity,
      json_agg(
        json_build_object(
          'term', ts.term,
          'tag', ts.tag,
          'similarity', ts.sim
        )
        ORDER BY ts.sim DESC
      ) AS matches
    FROM products p
    JOIN term_scores ts ON ts.id = p.id
    GROUP BY p.id
    HAVING AVG(ts.sim) >= ${minAvg}
    ORDER BY avg_similarity DESC
    LIMIT ${3}
  `;

    // console.log('========================================');
    // console.log('input tags:', cleaned);
    // console.log(`products with avg >= ${minAvg}: ${rows.length}`);

    // rows.forEach((r, i) => {
    //   console.log(
    //     `\n#${i + 1} ${r.label} (id=${r.id}) avg=${Number(r.avg_similarity).toFixed(3)}`,
    //   );
    //   console.table(
    //     r.matches.map((m) => ({
    //       'input tag': m.term,
    //       'product tag': m.tag,
    //       similarity: Number(m.similarity).toFixed(3),
    //     })),
    //   );
    // });
    // console.log('========================================');

    return rows[0] ?? null;
  }
}
