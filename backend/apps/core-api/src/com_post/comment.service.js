import {
  BadRequestException,
  Dependencies,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ComPostService } from './com_post.service.js';
import {
  COMMENT_SORTS,
  DEFAULT_LIMIT,
  MAX_CONTENT_LENGTH,
  MAX_LIMIT,
  MAX_OFFSET,
  normalizeVoteType,
  optionalUuid,
  parseChoice,
  parseInteger,
  requireUuid,
} from './com_post.validation.js';

const VISIBLE_COMMENT_WHERE = {
  OR: [{ deletedAt: null }, { replies: { some: {} } }],
};

const COMMENT_INCLUDE = {
  user: { select: { id: true, name: true, avatarUrl: true } },
  products: { select: { id: true, name: true, imageUrl: true } },
  shops: { select: { id: true, name: true, location: true, isVerified: true } },
  _count: {
    select: {
      replies: { where: VISIBLE_COMMENT_WHERE },
    },
  },
};

// "best" puts the most upvoted first, with fewer downvotes breaking ties.
const COMMENT_ORDER = {
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  best: [
    { upvotes: 'desc' },
    { downvotes: 'asc' },
    { createdAt: 'asc' },
    { id: 'asc' },
  ],
};

function buildCommentInclude(userId) {
  return {
    ...COMMENT_INCLUDE,
    ...(userId && {
      votes: { where: { userId }, select: { type: true } },
    }),
  };
}

function formatComment(comment) {
  const { votes, ...rest } = comment;
  if (rest.deletedAt) {
    return {
      ...rest,
      content: null,
      userId: null,
      user: null,
      products: [],
      shops: [],
      userVote: null,
    };
  }
  return {
    ...rest,
    userVote: votes?.[0]?.type ?? null,
  };
}

@Injectable()
@Dependencies(PrismaService, ComPostService)
export class CommentService {
  logger = new Logger(CommentService.name);

  constructor(prisma, comPostService) {
    this.prisma = prisma;
    this.comPostService = comPostService;
  }

  async createComment(
    userId,
    comPostId,
    { content, parentId, productIds, shopIds } = {},
  ) {
    const validUserId = requireUuid(userId, 'userId');
    const validPostId = requireUuid(comPostId, 'comPostId');

    const commentContent = typeof content === 'string' ? content.trim() : '';
    if (!commentContent) throw new BadRequestException('content is required');
    if (commentContent.length > MAX_CONTENT_LENGTH) {
      throw new BadRequestException(
        `content must be at most ${MAX_CONTENT_LENGTH} characters`,
      );
    }

    const validParentId = optionalUuid(parentId, 'parentId');

    const [post, parent, resolvedProductIds, resolvedShopIds] =
      await Promise.all([
        this.prisma.comPost.findUnique({
          where: { id: validPostId },
          select: { id: true },
        }),
        validParentId
          ? this.prisma.comment.findUnique({
              where: {
                id_comPostId: { id: validParentId, comPostId: validPostId },
              },
              select: { id: true, deletedAt: true },
            })
          : null,
        this.comPostService.resolveProducts(productIds),
        this.comPostService.resolveShops(shopIds),
      ]);

    if (!post) throw new NotFoundException('Community post not found');
    if (validParentId) {
      if (!parent) {
        throw new BadRequestException('Parent comment not found on this post');
      }
      if (parent.deletedAt) {
        throw new BadRequestException('Cannot reply to a deleted comment');
      }
    }

    const comment = await this.prisma.comment.create({
      data: {
        comPostId: validPostId,
        userId: validUserId,
        parentId: validParentId,
        content: commentContent,
        ...(resolvedProductIds.length > 0 && {
          products: { connect: resolvedProductIds.map((id) => ({ id })) },
        }),
        ...(resolvedShopIds.length > 0 && {
          shops: { connect: resolvedShopIds.map((id) => ({ id })) },
        }),
      },
      include: COMMENT_INCLUDE,
    });

    this.logger.log(`Created comment ${comment.id} on post ${validPostId}`);
    return formatComment(comment);
  }

  async listComments(
    comPostId,
    { limit, offset, parentId, sort, userId } = {},
  ) {
    const validPostId = requireUuid(comPostId, 'comPostId');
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
    const parentFilter = optionalUuid(parentId, 'parentId');
    const viewerId = optionalUuid(userId, 'userId');
    const sortBy = parseChoice(sort, 'sort', COMMENT_SORTS, 'oldest');

    const postExists = await this.prisma.comPost.findUnique({
      where: { id: validPostId },
      select: { id: true },
    });
    if (!postExists) throw new NotFoundException('Community post not found');

    const where = {
      comPostId: validPostId,
      parentId: parentFilter,
      ...VISIBLE_COMMENT_WHERE,
    };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.comment.findMany({
        where,
        orderBy: COMMENT_ORDER[sortBy],
        take,
        skip,
        include: buildCommentInclude(viewerId),
      }),
      this.prisma.comment.count({ where }),
    ]);

    return {
      comments: rows.map(formatComment),
      total,
      limit: take,
      offset: skip,
    };
  }

  // The signed-in user's own comments, each with the post it belongs to.
  async listMyComments(userId, { limit, offset, sort } = {}) {
    const validUserId = requireUuid(userId, 'userId');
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
    const sortBy = parseChoice(sort, 'sort', COMMENT_SORTS, 'newest');
    const where = { userId: validUserId, deletedAt: null };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.comment.findMany({
        where,
        orderBy: COMMENT_ORDER[sortBy],
        take,
        skip,
        include: {
          ...buildCommentInclude(validUserId),
          comPost: { select: { id: true, title: true } },
        },
      }),
      this.prisma.comment.count({ where }),
    ]);

    return {
      comments: rows.map(formatComment),
      total,
      limit: take,
      offset: skip,
    };
  }

  async updateComment(userId, commentId, { content, productIds, shopIds } = {}) {
    const validUserId = requireUuid(userId, 'userId');
    const validCommentId = requireUuid(commentId, 'commentId');

    const existing = await this.prisma.comment.findUnique({
      where: { id: validCommentId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Comment not found');
    }
    if (existing.userId !== validUserId) {
      throw new ForbiddenException('You can only edit your own comments');
    }

    const data = {};

    if (content !== undefined) {
      const commentContent = typeof content === 'string' ? content.trim() : '';
      if (!commentContent) throw new BadRequestException('content is required');
      if (commentContent.length > MAX_CONTENT_LENGTH) {
        throw new BadRequestException(
          `content must be at most ${MAX_CONTENT_LENGTH} characters`,
        );
      }
      data.content = commentContent;
    }

    const [resolvedProductIds, resolvedShopIds] = await Promise.all([
      productIds !== undefined
        ? this.comPostService.resolveProducts(productIds)
        : undefined,
      shopIds !== undefined
        ? this.comPostService.resolveShops(shopIds)
        : undefined,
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

    const updated = await this.prisma.comment.update({
      where: { id: validCommentId },
      data,
      include: buildCommentInclude(validUserId),
    });

    this.logger.log(`Updated comment ${validCommentId}`);
    return formatComment(updated);
  }

  async deleteComment(userId, commentId) {
    const validUserId = requireUuid(userId, 'userId');
    const validCommentId = requireUuid(commentId, 'commentId');

    const existing = await this.prisma.comment.findUnique({
      where: { id: validCommentId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Comment not found');
    }
    if (existing.userId !== validUserId) {
      throw new ForbiddenException('You can only delete your own comments');
    }

    await this.prisma.comment.update({
      where: { id: validCommentId },
      data: {
        deletedAt: new Date(),
        products: { set: [] },
        shops: { set: [] },
      },
    });

    this.logger.log(`Soft-deleted comment ${validCommentId}`);
    return { id: validCommentId, deleted: true };
  }

  // Sending the same vote type toggles it off; sending the opposite switches it.
  async voteComment(userId, commentId, type) {
    const validUserId = requireUuid(userId, 'userId');
    const validCommentId = requireUuid(commentId, 'commentId');
    const voteType = normalizeVoteType(type);

    return this.prisma.$transaction(async (tx) => {
      const comment = await tx.comment.findUnique({
        where: { id: validCommentId },
        select: { id: true, deletedAt: true },
      });
      if (!comment || comment.deletedAt) {
        throw new NotFoundException('Comment not found');
      }

      const voteKey = { userId: validUserId, commentId: validCommentId };
      const existing = await tx.commentVote.findUnique({
        where: { userId_commentId: voteKey },
        select: { type: true },
      });

      let counterUpdate;
      let userVote;

      if (!existing) {
        await tx.commentVote.create({
          data: { ...voteKey, type: voteType },
        });
        counterUpdate =
          voteType === 'UP'
            ? { upvotes: { increment: 1 } }
            : { downvotes: { increment: 1 } };
        userVote = voteType;
      } else if (existing.type === voteType) {
        await tx.commentVote.delete({
          where: { userId_commentId: voteKey },
        });
        counterUpdate =
          voteType === 'UP'
            ? { upvotes: { decrement: 1 } }
            : { downvotes: { decrement: 1 } };
        userVote = null;
      } else {
        await tx.commentVote.update({
          where: { userId_commentId: voteKey },
          data: { type: voteType },
        });
        counterUpdate =
          voteType === 'UP'
            ? { upvotes: { increment: 1 }, downvotes: { decrement: 1 } }
            : { upvotes: { decrement: 1 }, downvotes: { increment: 1 } };
        userVote = voteType;
      }

      const updated = await tx.comment.update({
        where: { id: validCommentId },
        data: counterUpdate,
        select: { id: true, upvotes: true, downvotes: true },
      });

      return { ...updated, userVote };
    });
  }
}
