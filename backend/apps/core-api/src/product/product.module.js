import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';
import { CheckService } from './check.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ProductController],
  providers: [ProductService, CheckService],
  exports: [ProductService, CheckService]
})
export class ProductModule {}
