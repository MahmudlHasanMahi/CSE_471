import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProductController } from './product.controller.js';
import { PublicProductController } from './public_product.controller.js';
import { ProductService } from './product.service.js';
import { CheckService } from './check.service.js';
import { EnrichService } from './enrich.service.js';
import { CreateService } from './create.service.js';
import { ScrapeService } from './scrape.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ProductController, PublicProductController],
  providers: [ProductService, CheckService, EnrichService, CreateService, ScrapeService],
  exports: [ProductService, CheckService, CreateService, ScrapeService],
})
export class ProductModule {}
