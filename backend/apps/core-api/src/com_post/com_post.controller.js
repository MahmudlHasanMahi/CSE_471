import {
  Bind,
  Body,
  Controller,
  Delete,
  Dependencies,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ComPostService } from './com_post.service.js';
import { CommentService } from './comment.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('com-posts')
@UseGuards(JwtAuthGuard)
@Dependencies(ComPostService, CommentService)
export class ComPostController {
  constructor(comPostService, commentService) {
    this.comPostService = comPostService;
    this.commentService = commentService;
  }

  // ---- Community Posts ----

  @Post()
  @Bind(Req(), Body())
  async create(req, body) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    const { title, description, tags, productIds, shopIds } = body ?? {};
    return this.comPostService.createComPost(userId, {
      title,
      description,
      tags,
      productIds,
      shopIds,
    });
  }

  @Get()
  @Bind(Req(), Query())
  async list(req, query) {
    const { limit, offset, productId, shopId, tag, q, sort, authorId, voted } =
      query ?? {};
    return this.comPostService.listComPosts({
      limit,
      offset,
      productId,
      shopId,
      tag,
      q,
      sort,
      authorId,
      voted,
      userId: req.user?.sub,
    });
  }

  // ---- The signed-in user (declared before the :postId routes) ----

  @Get('me/stats')
  @Bind(Req())
  async myStats(req) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    return this.comPostService.getStats(userId);
  }

  @Get('me/comments')
  @Bind(Req(), Query())
  async myComments(req, query) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    const { limit, offset, sort } = query ?? {};
    return this.commentService.listMyComments(userId, { limit, offset, sort });
  }

  // ---- Comments (declared before :postId wildcard routes) ----

  @Post(':postId/comments')
  @Bind(Req(), Param('postId'), Body())
  async createComment(req, postId, body) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    const { content, parentId, productIds, shopIds } = body ?? {};
    return this.commentService.createComment(userId, postId, {
      content,
      parentId,
      productIds,
      shopIds,
    });
  }

  @Get(':postId/comments')
  @Bind(Req(), Param('postId'), Query())
  async listComments(req, postId, query) {
    const { limit, offset, parentId, sort } = query ?? {};
    return this.commentService.listComments(postId, {
      limit,
      offset,
      parentId,
      sort,
      userId: req.user?.sub,
    });
  }

  @Patch('comments/:commentId')
  @Bind(Req(), Param('commentId'), Body())
  async updateComment(req, commentId, body) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    const { content, productIds, shopIds } = body ?? {};
    return this.commentService.updateComment(userId, commentId, {
      content,
      productIds,
      shopIds,
    });
  }

  @Delete('comments/:commentId')
  @Bind(Req(), Param('commentId'))
  async deleteComment(req, commentId) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    return this.commentService.deleteComment(userId, commentId);
  }

  @Post('comments/:commentId/vote')
  @Bind(Req(), Param('commentId'), Body())
  async voteComment(req, commentId, body) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    return this.commentService.voteComment(userId, commentId, body?.type);
  }

  // ---- Single Community Post ----

  @Get(':postId')
  @Bind(Req(), Param('postId'))
  async getOne(req, postId) {
    return this.comPostService.getComPost(postId, req.user?.sub);
  }

  @Patch(':postId')
  @Bind(Req(), Param('postId'), Body())
  async update(req, postId, body) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    const { title, description, tags, productIds, shopIds } = body ?? {};
    return this.comPostService.updateComPost(userId, postId, {
      title,
      description,
      tags,
      productIds,
      shopIds,
    });
  }

  @Delete(':postId')
  @Bind(Req(), Param('postId'))
  async remove(req, postId) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    return this.comPostService.deleteComPost(userId, postId);
  }

  @Post(':postId/vote')
  @Bind(Req(), Param('postId'), Body())
  async vote(req, postId, body) {
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    return this.comPostService.voteComPost(userId, postId, body?.type);
  }
}
