import {
  BadRequestException,
  Dependencies,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const SHOP_TYPES = ['physical', 'online'];
const STATUSES = ['active', 'closed', 'pending', 'hidden'];
const ORIGINS = ['seller', 'auto_registered', 'scraper'];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function text(value, label, maxLength, required = false) {
  if (value != null && typeof value !== 'string') {
    throw new BadRequestException(`${label} must be a string`);
  }

  const str = value?.trim() ?? '';
  if (!str) {
    if (required) throw new BadRequestException(`${label} is required`);
    return null;
  }
  if (str.length > maxLength) {
    throw new BadRequestException(
      `${label} must be at most ${maxLength} characters`,
    );
  }
  return str;
}

function oneOf(value, allowed, defaultValue, label) {
  if (value == null || value === '') return defaultValue;
  if (!allowed.includes(value)) {
    throw new BadRequestException(
      `${label} must be one of: ${allowed.join(', ')}`,
    );
  }
  return value;
}

function coordinate(value, max, label) {
  if (value == null || String(value).trim() === '') return null;

  const number = Number(value);
  if (!Number.isFinite(number) || Math.abs(number) > max) {
    throw new BadRequestException(
      `${label} must be a number between -${max} and ${max}`,
    );
  }
  return number;
}

@Injectable()
@Dependencies(PrismaService)
export class ShopService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  findAll() {
    return this.prisma.shop.findMany({ orderBy: { createdAt: 'desc' } });
  }

  // Shops within `km` (straight line) of the user, nearest first
  // With productId: only shops that list it, with stock and price range
  async findNearby(lat, lng, km, productId) {
    const latitude = coordinate(lat, 90, 'lat');
    const longitude = coordinate(lng, 180, 'lng');
    if (latitude === null || longitude === null) {
      throw new BadRequestException('lat and lng are required');
    }

    const radius = Number(km);
    if (!Number.isFinite(radius) || radius <= 0 || radius > 100) {
      throw new BadRequestException('km must be a number above 0, up to 100');
    }

    if (productId !== undefined && !UUID_PATTERN.test(productId)) {
      throw new BadRequestException('A valid product_id is required');
    }

    // Haversine formula; 6371 is the Earth's radius in km
    const shops = await this.prisma.$queryRaw`
      SELECT * FROM (
        SELECT
          id,
          name,
          location,
          address,
          latitude::float8 AS latitude,
          longitude::float8 AS longitude,
          shop_type AS "shopType",
          is_verified AS "isVerified",
          6371 * 2 * asin(least(1, sqrt(
            power(sin(radians(latitude::float8 - ${latitude}::float8) / 2), 2) +
            cos(radians(${latitude}::float8)) * cos(radians(latitude::float8)) *
            power(sin(radians(longitude::float8 - ${longitude}::float8) / 2), 2)
          ))) AS "distanceKm"
        FROM shops
        WHERE latitude IS NOT NULL
          AND longitude IS NOT NULL
          AND shop_type = 'physical'
          AND status NOT IN ('closed', 'hidden')
      ) AS nearby
      WHERE "distanceKm" <= ${radius}::float8
      ORDER BY "distanceKm"
    `;

    return productId ? this.addProductDetails(shops, productId) : shops;
  }

  async addProductDetails(shops, productId) {
    const listings = await this.prisma.shopProductTemp.findMany({
      where: { productId, shopId: { in: shops.map((shop) => shop.id) } },
      include: { product: { select: { sourcePrice: true } } },
    });
    const byShop = new Map(listings.map((item) => [item.shopId, item]));

    return Promise.all(
      shops
        .filter((shop) => byShop.has(shop.id))
        .map(async (shop) => {
          const { inStock, stockQty, product } = byShop.get(shop.id);

          // The 10 latest purchase posts here that include this product
          const posts = await this.prisma.post.findMany({
            where: { shopId: shop.id, items: { some: { productId } } },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            take: 10,
            select: {
              items: { where: { productId }, select: { price: true } },
            },
          });
          const prices = posts.flatMap((post) =>
            post.items.map((item) => Number(item.price)),
          );
          if (prices.length === 0) prices.push(Number(product.sourcePrice));

          return {
            ...shop,
            inStock,
            stockQty: stockQty === null ? null : Number(stockQty),
            minPrice: Math.min(...prices),
            maxPrice: Math.max(...prices),
          };
        }),
    );
  }

  async searchByName(name, { limit = 20, threshold = 0.3 } = {}) {
    const query = typeof name === 'string' ? name.trim() : '';
    if (!query) return [];

    const take = Math.min(Math.max(Number(limit) || 20, 1), 50);

    return this.prisma.$queryRaw`
      WITH terms AS (
        SELECT DISTINCT lower(term) AS term
        FROM regexp_split_to_table(${query}, '\\s+') AS term
        WHERE term <> ''
      )
      SELECT
        s.id,
        s.name,
        s.location,
        s.address,
        s.shop_type AS "shopType",
        s.is_verified AS "isVerified"
      FROM shops s
      JOIN terms t ON word_similarity(t.term, lower(s.name)) >= ${threshold}
      GROUP BY s.id
      ORDER BY
        count(*) DESC,
        sum(word_similarity(t.term, lower(s.name))) DESC,
        s.name ASC
      LIMIT ${take}
    `;
  }

  // All products listed in one shop, including out-of-stock ones.
  // With productId: only that product, or [] if the shop doesn't list it.
  // Reads the temporary ShopProductTemp table: when the real table arrives,
  // change the query here and keep the returned shape the same.
  async findProducts(shopId, productId) {
    if (!UUID_PATTERN.test(shopId)) {
      throw new BadRequestException('A valid shop id is required');
    }

    if (productId !== undefined && !UUID_PATTERN.test(productId)) {
      throw new BadRequestException('A valid product_id is required');
    }

    const shop = await this.prisma.shop.findUnique({
      where: { id: shopId },
      select: { id: true },
    });
    if (!shop) throw new NotFoundException(`Shop ${shopId} not found`);

    const listings = await this.prisma.shopProductTemp.findMany({
      where: { shopId, ...(productId !== undefined ? { productId } : {}) },
      include: { product: { include: { category: true } } },
      orderBy: { product: { name: 'asc' } },
    });

    const ranges = await this.findPriceRanges(shopId);

    return listings.map(({ product, stockQty, inStock, updatedAt }) => {
      // No purchases yet: both values are the source price
      const sourcePrice = Number(product.sourcePrice);
      const { min = sourcePrice, max = sourcePrice } =
        ranges.get(product.id) ?? {};

      return {
        productId: product.id,
        name: product.name,
        brand: product.brand,
        description: product.description,
        imageUrl: product.imageUrl,
        unit: product.unit,
        category: product.category.name,
        minPrice: min,
        maxPrice: max,
        stockQty,
        inStock,
        updatedAt,
      };
    });
  }

  // Map of productId -> { min, max } from the product's 10 latest posts here
  async findPriceRanges(shopId) {
    const posts = await this.prisma.post.findMany({
      where: { shopId },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      select: { items: { select: { productId: true, price: true } } },
    });

    const ranges = new Map();
    for (const { items } of posts) {
      const counted = new Set(); // products already counted for this post

      for (const { productId, price } of items) {
        const range = ranges.get(productId) ?? {
          min: Infinity,
          max: -Infinity,
          count: 0,
        };
        if (!counted.has(productId)) {
          if (range.count === 10) continue;
          range.count += 1;
          counted.add(productId);
        }

        range.min = Math.min(range.min, Number(price));
        range.max = Math.max(range.max, Number(price));
        ranges.set(productId, range);
      }
    }

    return ranges;
  }

  create(user, body = {}) {
    const openingHours = body.openingHours || null;
    if (
      openingHours &&
      (typeof openingHours !== 'object' || Array.isArray(openingHours))
    ) {
      throw new BadRequestException('openingHours must be a JSON object');
    }

    return this.prisma.shop.create({
      data: {
        ownerId: user.sub,
        createdById: user.sub,
        name: text(body.name, 'Shop name', 120, true),
        location: text(body.location, 'Location', 200, true),
        address: text(body.address, 'Address', 300),
        shopType: oneOf(body.shopType, SHOP_TYPES, 'physical', 'shopType'),
        latitude: coordinate(body.latitude, 90, 'latitude'),
        longitude: coordinate(body.longitude, 180, 'longitude'),
        openingHours,
        status: oneOf(body.status, STATUSES, 'active', 'status'),
        origin: oneOf(body.origin, ORIGINS, 'seller', 'origin'),
      },
    });
  }

  // Used when posting a purchase: reuse the selected shop (shop.id present),
  // else find/register one. A shop not in the system is created unregistered
  // (unowned, unverified) with the location the user supplied.
  async resolveShop(user, shop = {}) {
    const shopId = text(shop.id, 'shop.id', 64);
    if (shopId) {
      if (!UUID_PATTERN.test(shopId)) {
        throw new BadRequestException('A valid shop.id is required');
      }

      const existing = await this.prisma.shop.findUnique({
        where: { id: shopId },
      });
      if (existing) return existing;
    }

    const name = text(shop.name, 'Shop name', 120, true);
    const location = text(shop.location, 'Location', 200, true);
    const latitude = coordinate(shop.latitude, 90, 'latitude');
    const longitude = coordinate(shop.longitude, 180, 'longitude');

    const existingByName = await this.prisma.shop.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existingByName) return existingByName;

    return this.prisma.shop.create({
      data: {
        ownerId: null,
        createdById: user.sub,
        name,
        location,
        address: null,
        shopType: 'physical',
        latitude,
        longitude,
        status: 'pending',
        origin: 'auto_registered',
        isVerified: false,
      },
    });
  }
}
