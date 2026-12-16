import {
  BadRequestException,
  Bind,
  Body,
  Controller,
  Dependencies,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ProductService } from './product.service.js';
import { CheckService } from './check.service.js';
import { CreateService } from './create.service.js';
import { ScrapeService } from './scrape.service.js';
import { InternalServiceGuard } from '../common/internal-service.guard.js';

@Controller('internal/products')
@UseGuards(InternalServiceGuard)
@Dependencies(ProductService, CheckService, CreateService, ScrapeService)
export class ProductController {
  constructor(productService, checkService, createService, scrapeService) {
    this.productService = productService;
    this.checkService = checkService;
    this.createService = createService;
    this.scrapeService = scrapeService;
  }

  @Post('search-by-tag')
  @Bind(Body())
  async searchByTag(body) {
    const query = typeof body?.query === 'string' ? body.query.trim() : '';
    if (!query) throw new BadRequestException('query is required');

    const results = await this.productService.searchByTag(query, { limit: 10 });
    return { ids: results.map((r) => r.id) };
  }

  @Post('check')
  @Bind(Body())
  async check(body) {
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name) throw new BadRequestException('name is required');

    return this.checkService.check(name);
  }

  @Post('create')
  @Bind(Body())
  async create(body) {
    const { name, price, unit, source, checked, category } = body ?? {};
    return this.createService.createProduct({
      name,
      price,
      unit,
      source,
      checked,
      category,
    });
  }

  @Post('scrape')
  @Bind(Body())
  async scrape(body) {
    const { source, limit, maxScrolls, delayMs } = body ?? {};
    return this.scrapeService.scrape({
      source,
      limit,
      maxScrolls,
      delayMs,
    });
  }
}
