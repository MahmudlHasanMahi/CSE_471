import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ComPostController } from './com_post.controller.js';
import { ComPostService } from './com_post.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ComPostController],
  providers: [ComPostService],
  exports: [ComPostService],
})
export class ComPostModule {}
