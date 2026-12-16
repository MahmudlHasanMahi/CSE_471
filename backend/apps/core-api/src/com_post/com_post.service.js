import {
  BadRequestException,
  Dependencies,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_TITLE_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 10000;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
// Prisma's skip is a 32-bit int, so a huge offset would throw a 500.
const MAX_OFFSET = 1_000_000;

// Returns a trimmed uuid string, or null when the value was not provided.
// A malformed uuid would make Prisma throw a 500, so reject it here.
function optionalUuid(value, field) {
  if (value === undefined || value === null) return null;
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id) return null;
  if (!UUID_RE.test(id)) {
    throw new BadRequestException(`${field} must be a valid id`);
  }
  return id;
}

// Query-string values arrive as strings, so accept both strings and numbers.
function parseInteger(value, field, { fallback, min, max }) {
  const raw = typeof value === 'string' ? value.trim() : value;
  if (raw === undefined || raw === null || raw === '') return fallback;

  const n = typeof raw === 'string' ? Number(raw) : raw;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) {
    throw new BadRequestException(
      `${field} must be an integer between ${min} and ${max}`,
    );
  }
  return n;
}

// Tags are user-entered flairs: trim, drop empties, dedupe (case-insensitive).
function normalizeTags(tags) {
  if (tags === undefined || tags === null) return [];
  if (!Array.isArray(tags)) {
    throw new BadRequestException('tags must be an array of strings');
  }

  const seen = new Set();
  const result = [];
  for (const tag of tags) {
    if (typeof tag !== 'string') {
      throw new BadRequestException('tags must be an array of strings');
    }
    const clean = tag.trim();
    if (!clean) continue;
    if (clean.length > MAX_TAG_LENGTH) {
      throw new BadRequestException(
        `each tag must be at most ${MAX_TAG_LENGTH} characters`,
      );
    }
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }

  if (result.length > MAX_TAGS) {
    throw new BadRequestException(`at most ${MAX_TAGS} tags are allowed`);
  }
  return result;
}

@Injectable()
@Dependencies(PrismaService)
export class ComPostService {
  logger = new Logger(ComPostService.name);

  constructor(prisma) {
    this.prisma = prisma;
  }

  // userId must come from the verified JWT (sub), never from the request body.
  async createComPost(
    userId,
    { title, description, tags, productId, shopId } = {},
  ) {
    // ---- Validate input ----
    if (typeof userId !== 'string' || !UUID_RE.test(userId)) {
      throw new BadRequestException('userId must be a valid user id');
    }

    const postTitle = typeof title === 'string' ? title.trim() : '';
    if (!postTitle) throw new BadRequestException('title is required');
    if (postTitle.length > MAX_TITLE_LENGTH) {
      throw new BadRequestException(
        `title must be at most ${MAX_TITLE_LENGTH} characters`,
      );
    }

    const postDescription =
      typeof description === 'string' ? description.trim() : '';
    if (!postDescription) throw new BadRequestException('description is required');
    if (postDescription.length > MAX_DESCRIPTION_LENGTH) {
      throw new BadRequestException(
        `description must be at most ${MAX_DESCRIPTION_LENGTH} characters`,
      );
    }

    const postTags = normalizeTags(tags);
    const resolvedProductId = await this.resolveProduct(productId);

    // TODO: once a Shop model exists, check that the shop exists here like
    // resolveProduct does. Until then this only validates the uuid format.
    const resolvedShopId = optionalUuid(shopId, 'shopId');

    // ---- Insert ----
    const post = await this.prisma.comPost.create({
      data: {
        userId,
        title: postTitle,
        description: postDescription,
        tags: postTags,
        productId: resolvedProductId,
        shopId: resolvedShopId,
      },
    });

    this.logger.log(`Created community post ${post.id}`);
    return post;
  }

  async listComPosts({ limit, offset, productId, shopId } = {}) {
    const take = parseInteger(limit, 'limit', {
      fallback: DEFAULT_LIMIT,
      min: 1,
      max: MAX_LIMIT,
    });
    const skip = parseInteger(offset, 'offset', {
      fallback: 0,
      min: 0,
      max: MAX_OFFSET,
    });

    // Filters are optional; when both are given a post must match both.
    const where = {};
    const productFilter = optionalUuid(productId, 'productId');
    const shopFilter = optionalUuid(shopId, 'shopId');
    if (productFilter) where.productId = productFilter;
    if (shopFilter) where.shopId = shopFilter;

    const [posts, total] = await this.prisma.$transaction([
      this.prisma.comPost.findMany({
        where,
        // id is a tie-breaker so posts with identical timestamps keep a stable
        // order and never repeat or vanish between pages.
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        skip,
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
          product: { select: { id: true, name: true, imageUrl: true } },
        },
      }),
      this.prisma.comPost.count({ where }),
    ]);

    return { posts, total, limit: take, offset: skip };
  }

  async resolveProduct(productId) {
    const id = optionalUuid(productId, 'productId');
    if (!id) return null;

    const found = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new BadRequestException('Product not found');

    return found.id;
  }
}
