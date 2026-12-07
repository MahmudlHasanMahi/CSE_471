import { Module } from '@nestjs/common';
import { PostController } from './post.controller';
import { PostService } from './post.service';
import { ReceiptService } from './receipt.service';

@Module({
  controllers: [PostController],
  providers: [PostService, ReceiptService],
  exports: [PostService],
})
export class PostModule {}
