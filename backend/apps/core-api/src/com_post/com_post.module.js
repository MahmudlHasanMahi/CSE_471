import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ComPostController } from './com_post.controller.js';
import { ComPostService } from './com_post.service.js';
import { CommentService } from './comment.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ComPostController],
  providers: [ComPostService, CommentService],
  exports: [ComPostService, CommentService],
})
export class ComPostModule {}
