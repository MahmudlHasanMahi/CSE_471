import {
  BadRequestException,
  Dependencies,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  DEFAULT_LIMIT,
  MAX_DESCRIPTION_LENGTH,
  MAX_LIMIT,
  MAX_OFFSET,
  MAX_PRODUCTS,
  MAX_SEARCH_LENGTH,
  MAX_SHOPS,
  MAX_TITLE_LENGTH,
  POST_SORTS,
  TRENDING_WINDOW_DAYS,
  escapeLike,
  normalizeTags,
  normalizeUuidArray,
  normalizeVoteType,
  optionalUuid,
  parseChoice,
  parseInteger,
  requireUuid,
} from './com_post.validation.js';

const COM_POST_INCLUDE = {
  user: { select: { id: true, name: true, avatarUrl: true } },
  products: { select: { id: true, name: true, imageUrl: true } },
  shops: { select: { id: true, name: true, location: true, isVerified: true } },
  _count: {
    select: {
      comments: { where: { deletedAt: null } },
    },
  },
};

function buildComPostInclude(userId) {
  return {
    ...COM_POST_INCLUDE,
    ...(userId && {
      votes: { where: { userId }, select: { type: true } },
    }),
  };
}

function formatComPost(post) {
  const { votes, ...rest } = post;
  return {
    ...rest,
    userVote: votes?.[0]?.type ?? null,
  };
}

@Injectable()
@Dependencies(PrismaService)
export class ComPostService {
  logger = new Logger(ComPostService.name);

  constructor(prisma) {
    this.prisma = prisma;
  }

  async createComPost(
    userId,
    { title, description, tags, productIds, shopIds } = {},
  ) {
    const validUserId = requireUuid(userId, 'userId');

    const postTitle = typeof title === 'string' ? title.trim() : '';
    if (!postTitle) throw new BadRequestException('title is required');
    if (postTitle.length > MAX_TITLE_LENGTH) {
      throw new BadRequestException(
        `title must be at most ${MAX_TITLE_LENGTH} characters`,
      );
    }

    const postDescription =
      typeof description === 'string' ? description.trim() : '';
    if (!postDescription) {
      throw new BadRequestException('description is required');
    }
    if (postDescription.length > MAX_DESCRIPTION_LENGTH) {
      throw new BadRequestException(
        `description must be at most ${MAX_DESCRIPTION_LENGTH} characters`,
      );
    }

    const postTags = normalizeTags(tags);
    const [resolvedProductIds, resolvedShopIds] = await Promise.all([
      this.resolveProducts(productIds),
      this.resolveShops(shopIds),
    ]);

    const post = await this.prisma.comPost.create({
      data: {
        userId: validUserId,
        title: postTitle,
        description: postDescription,
        tags: postTags,
        ...(resolvedProductIds.length > 0 && {
          products: { connect: resolvedProductIds.map((id) => ({ id })) },
        }),
        ...(resolvedShopIds.length > 0 && {
          shops: { connect: resolvedShopIds.map((id) => ({ id })) },
        }),
      },
      include: COM_POST_INCLUDE,
    });

    this.logger.log(`Created community post ${post.id}`);
    return formatComPost(post);
  }

  // sort: recent (default) | trending (most upvoted of the last week) | top
  // authorId: only that user's posts. voted: UP | DOWN, posts the viewer voted on.
  async listComPosts({
    limit,
    offset,
    productId,
    shopId,
    tag,
    q,
    sort,
    authorId,
    voted,
    userId,
  } = {}) {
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

    const productFilter = optionalUuid(productId, 'productId');
    const shopFilter = optionalUuid(shopId, 'shopId');
    const viewerId = optionalUuid(userId, 'userId');
    const authorFilter = optionalUuid(authorId, 'authorId');
    const votedFilter = voted ? normalizeVoteType(voted) : null;
    const sortBy = parseChoice(sort, 'sort', POST_SORTS, 'recent');
    const tagFilter = typeof tag === 'string' && tag.trim() ? tag.trim() : null;
    const searchQuery = typeof q === 'string' ? q.trim() : '';

    if (searchQuery) {
      // Search ranks by relevance, so `sort` does not apply.
      if (authorFilter || votedFilter) {
        throw new BadRequestException(
          'q cannot be combined with authorId or voted',
        );
      }
      if (searchQuery.length > MAX_SEARCH_LENGTH) {
        throw new BadRequestException(
          `q must be at most ${MAX_SEARCH_LENGTH} characters`,
        );
      }
      return this.searchComPosts({
        searchQuery,
        take,
        skip,
        productFilter,
        shopFilter,
        tagFilter,
        viewerId,
      });
    }

    const where = {};
    if (productFilter) where.products = { some: { id: productFilter } };
    if (shopFilter) where.shops = { some: { id: shopFilter } };
    if (tagFilter) where.tags = { has: tagFilter };
    if (authorFilter) where.userId = authorFilter;
    if (votedFilter) {
      // Without a signed-in viewer there is nothing they could have voted on.
      if (!viewerId) return { posts: [], total: 0, limit: take, offset: skip };
      where.votes = { some: { userId: viewerId, type: votedFilter } };
    }
    if (sortBy === 'trending') {
      const windowMs = TRENDING_WINDOW_DAYS * 24 * 60 * 60 * 1000;
      where.createdAt = { gte: new Date(Date.now() - windowMs) };
    }

    const orderBy = [{ createdAt: 'desc' }, { id: 'desc' }];
    if (sortBy !== 'recent') orderBy.unshift({ upvotes: 'desc' });

    const [posts, total] = await this.prisma.$transaction([
      this.prisma.comPost.findMany({
        where,
        orderBy,
        take,
        skip,
        include: buildComPostInclude(viewerId),
      }),
      this.prisma.comPost.count({ where }),
    ]);

    return {
      posts: posts.map(formatComPost),
      total,
      limit: take,
      offset: skip,
    };
  }

  async searchComPosts({
    searchQuery,
    take,
    skip,
    productFilter,
    shopFilter,
    tagFilter,
    viewerId,
  }) {
    const likePattern = `%${escapeLike(searchQuery)}%`;

    // Step 1: Fuzzy-match and rank IDs in Postgres using pg_trgm, while
    // respecting optional productId, shopId, and tag filters.
    // RAW SQL because of Fuzzy search
    const [result] = await this.prisma.$queryRaw`
      WITH scored AS (
        SELECT
          cp.id,
          cp.created_at,
          word_similarity(${searchQuery}::text, cp.title) AS title_sim,
          COALESCE(
            (
              SELECT MAX(
                GREATEST(
                  similarity(t, ${searchQuery}::text),
                  word_similarity(${searchQuery}::text, t)
                )
              )
              FROM unnest(cp.tags) AS t
            ),
            0
          ) AS tag_sim,
          (cp.title ILIKE ${likePattern} ESCAPE '\\') AS title_like,
          EXISTS (
            SELECT 1
            FROM unnest(cp.tags) AS t
            WHERE t ILIKE ${likePattern} ESCAPE '\\'
          ) AS tag_like
        FROM com_posts cp
        WHERE (${productFilter}::uuid IS NULL OR EXISTS (
            SELECT 1
            FROM "_ComPostToProduct" p
            WHERE p."A" = cp.id AND p."B" = ${productFilter}::uuid
          ))
          AND (${shopFilter}::uuid IS NULL OR EXISTS (
            SELECT 1
            FROM "_ComPostToShop" s
            WHERE s."A" = cp.id AND s."B" = ${shopFilter}::uuid
          ))
          AND (${tagFilter}::text IS NULL OR ${tagFilter}::text = ANY(cp.tags))
      ),
      matched AS (
        SELECT
          id,
          created_at,
          (
            title_sim * 1.2
            + tag_sim
            + CASE WHEN title_like THEN 0.5 ELSE 0 END
            + CASE WHEN tag_like THEN 0.4 ELSE 0 END
          ) AS score
        FROM scored
        WHERE title_like
          OR tag_like
          OR title_sim >= 0.3
          OR tag_sim >= 0.3
      ),
      paged AS (
        SELECT id, score, created_at
        FROM matched
        ORDER BY score DESC, created_at DESC, id DESC
        LIMIT ${take}::int
        OFFSET ${skip}::int
      )
      SELECT
        (SELECT COUNT(*)::int FROM matched) AS total,
        COALESCE(
          (SELECT ARRAY_AGG(id ORDER BY score DESC, created_at DESC, id DESC) FROM paged),
          ARRAY[]::uuid[]
        ) AS ids
    `;

    const total = Number(result?.total ?? 0);
    const ids = result?.ids ?? [];

    if (ids.length === 0) {
      return { posts: [], total, limit: take, offset: skip };
    }

    // Step 2: Hydrate full records with Prisma and restore the SQL rank order.
    const rows = await this.prisma.comPost.findMany({
      where: { id: { in: ids } },
      include: buildComPostInclude(viewerId),
    });

    const byId = new Map(rows.map((p) => [p.id, formatComPost(p)]));
    const posts = ids.map((id) => byId.get(id)).filter(Boolean);

    return { posts, total, limit: take, offset: skip };
  }

  async getComPost(postId, userId) {
    const validPostId = requireUuid(postId, 'postId');
    const viewerId = optionalUuid(userId, 'userId');

    const post = await this.prisma.comPost.findUnique({
      where: { id: validPostId },
      include: buildComPostInclude(viewerId),
    });
    if (!post) throw new NotFoundException('Community post not found');

    return formatComPost(post);
  }

  // Totals for the community profile. Points are upvotes minus downvotes over
  // all of the user's posts and (not deleted) comments.
  async getStats(userId) {
    const validUserId = requireUuid(userId, 'userId');
    const commentWhere = { userId: validUserId, deletedAt: null };

    const [profile, posts, comments] = await this.prisma.$transaction([
      this.prisma.profile.findUnique({
        where: { id: validUserId },
        select: { name: true, avatarUrl: true, createdAt: true },
      }),
      this.prisma.comPost.aggregate({
        where: { userId: validUserId },
        _count: { _all: true },
        _sum: { upvotes: true, downvotes: true },
      }),
      this.prisma.comment.aggregate({
        where: commentWhere,
        _count: { _all: true },
        _sum: { upvotes: true, downvotes: true },
      }),
    ]);

    const score = ({ _sum }) => (_sum.upvotes ?? 0) - (_sum.downvotes ?? 0);

    return {
      userId: validUserId,
      name: profile?.name ?? null,
      avatarUrl: profile?.avatarUrl ?? null,
      memberSince: profile?.createdAt ?? null,
      points: score(posts) + score(comments),
      postCount: posts._count._all,
      commentCount: comments._count._all,
    };
  }

  async updateComPost(
    userId,
    postId,
    { title, description, tags, productIds, shopIds } = {},
  ) {
    const validUserId = requireUuid(userId, 'userId');
    const validPostId = requireUuid(postId, 'postId');

    const existing = await this.prisma.comPost.findUnique({
      where: { id: validPostId },
      select: { id: true, userId: true },
    });
    if (!existing) throw new NotFoundException('Community post not found');
    if (existing.userId !== validUserId) {
      throw new ForbiddenException('You can only edit your own posts');
    }

    const data = {};

    if (title !== undefined) {
      const postTitle = typeof title === 'string' ? title.trim() : '';
      if (!postTitle) throw new BadRequestException('title is required');
      if (postTitle.length > MAX_TITLE_LENGTH) {
        throw new BadRequestException(
          `title must be at most ${MAX_TITLE_LENGTH} characters`,
        );
      }
      data.title = postTitle;
    }

    if (description !== undefined) {
      const postDescription =
        typeof description === 'string' ? description.trim() : '';
      if (!postDescription) {
        throw new BadRequestException('description is required');
      }
      if (postDescription.length > MAX_DESCRIPTION_LENGTH) {
        throw new BadRequestException(
          `description must be at most ${MAX_DESCRIPTION_LENGTH} characters`,
        );
      }
      data.description = postDescription;
    }

    if (tags !== undefined) {
      data.tags = normalizeTags(tags);
    }

    const [resolvedProductIds, resolvedShopIds] = await Promise.all([
      productIds !== undefined ? this.resolveProducts(productIds) : undefined,
      shopIds !== undefined ? this.resolveShops(shopIds) : undefined,
    ]);

    if (resolvedProductIds !== undefined) {
      data.products = { set: resolvedProductIds.map((id) => ({ id })) };
    }
    if (resolvedShopIds !== undefined) {
      data.shops = { set: resolvedShopIds.map((id) => ({ id })) };
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No valid fields provided for update');
    }

    const updated = await this.prisma.comPost.update({
      where: { id: validPostId },
      data,
      include: buildComPostInclude(validUserId),
    });

    this.logger.log(`Updated community post ${validPostId}`);
    return formatComPost(updated);
  }

  async deleteComPost(userId, postId) {
    const validUserId = requireUuid(userId, 'userId');
    const validPostId = requireUuid(postId, 'postId');

    const existing = await this.prisma.comPost.findUnique({
      where: { id: validPostId },
      select: { id: true, userId: true },
    });
    if (!existing) throw new NotFoundException('Community post not found');
    if (existing.userId !== validUserId) {
      throw new ForbiddenException('You can only delete your own posts');
    }

    await this.prisma.comPost.delete({ where: { id: validPostId } });

    this.logger.log(`Deleted community post ${validPostId}`);
    return { id: validPostId, deleted: true };
  }

  // Sending the same vote type toggles it off; sending the opposite switches it.
  async voteComPost(userId, postId, type) {
    const validUserId = requireUuid(userId, 'userId');
    const validPostId = requireUuid(postId, 'postId');
    const voteType = normalizeVoteType(type);

    return this.prisma.$transaction(async (tx) => {
      const post = await tx.comPost.findUnique({
        where: { id: validPostId },
        select: { id: true },
      });
      if (!post) throw new NotFoundException('Community post not found');

      const voteKey = { userId: validUserId, comPostId: validPostId };
      const existing = await tx.comPostVote.findUnique({
        where: { userId_comPostId: voteKey },
        select: { type: true },
      });

      let counterUpdate;
      let userVote;

      if (!existing) {
        await tx.comPostVote.create({
          data: { ...voteKey, type: voteType },
        });
        counterUpdate =
          voteType === 'UP'
            ? { upvotes: { increment: 1 } }
            : { downvotes: { increment: 1 } };
        userVote = voteType;
      } else if (existing.type === voteType) {
        await tx.comPostVote.delete({
          where: { userId_comPostId: voteKey },
        });
        counterUpdate =
          voteType === 'UP'
            ? { upvotes: { decrement: 1 } }
            : { downvotes: { decrement: 1 } };
        userVote = null;
      } else {
        await tx.comPostVote.update({
          where: { userId_comPostId: voteKey },
          data: { type: voteType },
        });
        counterUpdate =
          voteType === 'UP'
            ? { upvotes: { increment: 1 }, downvotes: { decrement: 1 } }
            : { upvotes: { decrement: 1 }, downvotes: { increment: 1 } };
        userVote = voteType;
      }

      const updated = await tx.comPost.update({
        where: { id: validPostId },
        data: counterUpdate,
        select: { id: true, upvotes: true, downvotes: true },
      });

      return { ...updated, userVote };
    });
  }

  async resolveProducts(productIds) {
    const ids = normalizeUuidArray(productIds, 'productIds', MAX_PRODUCTS);
    if (ids.length === 0) return [];

    const found = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (found.length !== ids.length) {
      throw new BadRequestException('One or more products were not found');
    }

    return found.map((p) => p.id);
  }

  async resolveShops(shopIds) {
    const ids = normalizeUuidArray(shopIds, 'shopIds', MAX_SHOPS);
    if (ids.length === 0) return [];

    const found = await this.prisma.shop.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (found.length !== ids.length) {
      throw new BadRequestException('One or more shops were not found');
    }

    return found.map((s) => s.id);
  }
}
