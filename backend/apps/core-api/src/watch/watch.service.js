import {
  BadRequestException,
  Dependencies,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const MAX_PRICE = 99999999.99; // matches Decimal(10, 2) on Watch.price
const MAX_DISTANCE_KM = 100;   // matches findNearby in shop.service.js (column allows up to 999.99)

// Shared include so every watch returned to the frontend has its product details
const WATCH_INCLUDE = {
  product: true,
};

// Prisma returns Decimal columns as Decimal objects, so convert them to plain JS numbers
function formatWatch(watch) {
  return {
    ...watch,
    price: Number(watch.price),
    latitude: Number(watch.latitude),
    longitude: Number(watch.longitude),
    distanceKm: Number(watch.distanceKm),
  };
}

// Validates a numeric input within [min, max] (or (min, max] when exclusiveMin is true)
function parseNumber(value, label, min, max, { exclusiveMin = false } = {}) {
  // Block null/undefined/empty strings/booleans first, since Number("") and Number(null) become 0
  // Note: 0 itself is still allowed here so equator/prime-meridian coordinates pass
  if (value == null || typeof value === 'boolean' || String(value).trim() === '') {
    throw new BadRequestException(`${label} must be a valid number.`);
  }

  const num = Number(value);
  const belowMin = exclusiveMin ? num <= min : num < min;
  if (!Number.isFinite(num) || belowMin || num > max) {
    const rule = exclusiveMin ? `greater than ${min}` : `at least ${min}`;
    throw new BadRequestException(`${label} must be ${rule} and at most ${max}.`);
  }

  return num;
}

// Straight-line distance between two lat/lng points in km (Haversine formula)
function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) ** 2;

  // 6371 is Earth's radius in km; Math.min(1, ...) prevents tiny floating-point overshoot past 1
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

@Injectable()
@Dependencies(PrismaService)
export class WatchService {
  logger = new Logger(WatchService.name);

  constructor(prisma) {
    this.prisma = prisma;
  }

  // Create a watch, or update it if the user is already watching this product
  async addWatch({
    userId,
    productId,
    price,
    latitude,
    longitude,
    distanceKm,
  } = {}) {
    if (!userId || !productId) {
      throw new BadRequestException('UserID and ProductID must be specified.');
    }

    const data = {
      price: parseNumber(price, 'Price', 0, MAX_PRICE, { exclusiveMin: true }),
      latitude: parseNumber(latitude, 'Latitude', -90, 90),
      longitude: parseNumber(longitude, 'Longitude', -180, 180),
      distanceKm: parseNumber(distanceKm, 'Distance (km)', 0, MAX_DISTANCE_KM, {
        exclusiveMin: true,
      }),
    };

    // upsert enforces 1 watch per (user, product) without throwing a duplicate-key error
    // userId_productId is the compound key name generated from @@id([userId, productId])
    const watch = await this.prisma.watch.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId, ...data },
      update: data,
      include: WATCH_INCLUDE,
    });

    this.logger.log(`Saved watch for product ${productId} by user ${userId}`);
    return formatWatch(watch);
  }

  // List all watches belonging to a user (uses the leading userId column of the primary key index)
  async listWatches({
    userId,
  } = {}) {
    if (!userId) {
      throw new BadRequestException('UserID must be specified.');
    }

    const watches = await this.prisma.watch.findMany({
      where: { userId },
      include: WATCH_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return watches.map(formatWatch);
  }

  // Get a single user's watch for one product (returns null if not watching)
  async getWatch({
    userId,
    productId,
  } = {}) {
    if (!userId || !productId) {
      throw new BadRequestException('UserID and ProductID must be specified.');
    }

    const watch = await this.prisma.watch.findUnique({
      where: { userId_productId: { userId, productId } },
      include: WATCH_INCLUDE,
    });

    return watch ? formatWatch(watch) : null;
  }

  // Partially or fully update an existing watch (fails with P2025 if not found or wrong owner)
  async updateWatch({
    userId,
    productId,
    price,
    latitude,
    longitude,
    distanceKm,
  } = {}) {
    if (!userId || !productId) {
      throw new BadRequestException('UserID and ProductID must be specified.');
    }

    // Only validate and update the fields the caller actually sent
    const data = {};
    if (price !== undefined) {
      data.price = parseNumber(price, 'Price', 0, MAX_PRICE, { exclusiveMin: true });
    }
    if (latitude !== undefined) {
      data.latitude = parseNumber(latitude, 'Latitude', -90, 90);
    }
    if (longitude !== undefined) {
      data.longitude = parseNumber(longitude, 'Longitude', -180, 180);
    }
    if (distanceKm !== undefined) {
      data.distanceKm = parseNumber(distanceKm, 'Distance (km)', 0, MAX_DISTANCE_KM, {
        exclusiveMin: true,
      });
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('At least one field to update must be provided.');
    }

    const updated = await this.prisma.watch.update({
      where: { userId_productId: { userId, productId } },
      data,
      include: WATCH_INCLUDE,
    });

    this.logger.log(`Updated watch for product ${productId} by user ${userId}`);
    return formatWatch(updated);
  }

  // Remove a watch (uses deleteMany so removing an already-deleted watch won't throw P2025)
  async removeWatch({
    userId,
    productId,
  } = {}) {
    if (!userId || !productId) {
      throw new BadRequestException('UserID and ProductID must be specified.');
    }

    const removed = await this.prisma.watch.deleteMany({
      where: { userId, productId },
    });

    this.logger.log(`Removed watch for product ${productId} by user ${userId}`);
    return removed;
  }

  // Internal helper (not an HTTP endpoint): called when a new purchase Post is created
  // Finds every watch where post price <= watch.price AND shop is within watch.distanceKm
  async findMatchingWatches({
    productId,
    price,
    latitude,
    longitude,
  } = {}) {
    // PostItem.productId and Shop.latitude/longitude are all nullable in the schema,
    // so skip safely instead of failing post creation when any of them is missing
    if (!productId || latitude == null || longitude == null) {
      return [];
    }

    const itemPrice = Number(price);
    const shopLat = Number(latitude);
    const shopLng = Number(longitude);
    if (
      !Number.isFinite(itemPrice) ||
      !Number.isFinite(shopLat) ||
      !Number.isFinite(shopLng)
    ) {
      return [];
    }

    // Step 1 (DB filter via @@index([productId])):
    // "post price <= watch price" is the same as "watch price >= post price" (gte)
    const candidates = await this.prisma.watch.findMany({
      where: {
        productId,
        price: { gte: itemPrice },
      },
      include: {
        user: { select: { id: true, name: true } },
        product: { select: { id: true, name: true } },
      },
    });

    // Step 2 (distance filter): keep only watches whose circle contains the shop
    return candidates
      .map((watch) => ({
        ...formatWatch(watch),
        distanceFromShopKm: haversineKm(
          shopLat,
          shopLng,
          Number(watch.latitude),
          Number(watch.longitude),
        ),
      }))
      .filter((watch) => watch.distanceFromShopKm <= watch.distanceKm);
  }
}
