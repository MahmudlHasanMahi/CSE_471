import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';
import { CheckService } from './check.service.js';
import { EnrichService } from './enrich.service.js';
import { CreateService } from './create.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ProductController],
  providers: [ProductService, CheckService, EnrichService, CreateService],
  exports: [ProductService, CheckService, CreateService],
})
export class ProductModule {}
