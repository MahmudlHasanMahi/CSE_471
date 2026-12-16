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
import { InternalServiceGuard } from '../common/internal-service.guard.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';

@Controller('/products')
@UseGuards(JwtAuthGuard)
@Dependencies(ProductService)
export class ProductController {
  constructor(productService) {
    this.productService = productService;
  }

  @Post('search-by-tag')
  @Bind(Body())
  async searchByTag(body) {
    const query = typeof body?.query === 'string' ? body.query.trim() : '';
    if (!query) throw new BadRequestException('query is required');

    const results = await this.productService.searchByTag(query, { limit: 10 });
    return { results: results.map(({ id, label }) => ({ id, label })) };
  }
}
