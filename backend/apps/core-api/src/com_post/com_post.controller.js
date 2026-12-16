import {
  Bind,
  Body,
  Controller,
  Dependencies,
  Get,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ComPostService } from './com_post.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('com-posts')
@UseGuards(JwtAuthGuard)
@Dependencies(ComPostService)
export class ComPostController {
  constructor(comPostService) {
    this.comPostService = comPostService;
  }

  @Post()
  @Bind(Req(), Body())
  async create(req, body) {
    // The author comes only from the verified JWT
    const userId = req.user?.sub;
    if (!userId) throw new UnauthorizedException();

    const { title, description, tags, productId, shopId } = body ?? {};
    return this.comPostService.createComPost(userId, {
      title,
      description,
      tags,
      productId,
      shopId,
    });
  }

  @Get()
  @Bind(Query())
  async list(query) {
    const { limit, offset, productId, shopId } = query ?? {};
    return this.comPostService.listComPosts({
      limit,
      offset,
      productId,
      shopId,
    });
  }
}
