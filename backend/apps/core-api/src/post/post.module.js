import { Module } from '@nestjs/common';
import { PostController } from './post.controller';
import { PostService } from './post.service';
import { ReceiptService } from './receipt.service';
import { ProductModule } from '../product/product.module';
import { ShopModule } from '../shop/shop.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, ProductModule, ShopModule],
  controllers: [PostController],
  providers: [PostService, ReceiptService],
  exports: [PostService],
})
export class PostModule {}
