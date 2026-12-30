import {
  Bind,
  Controller,
  Dependencies,
  Get,
  Param,
  Query,
} from '@nestjs/common';
import { ProductService } from './product.service.js';

@Controller('products')
@Dependencies(ProductService)
export class PublicProductController {
  constructor(productService) {
    this.productService = productService;
  }

  @Get()
  @Bind(Query())
  list(query) {
    return this.productService.list(query);
  }

  @Get('categories')
  listCategories() {
    return this.productService.listCategories();
  }

  @Get(':id/shops')
  @Bind(Param('id'))
  findShops(id) {
    return this.productService.findShops(id);
  }

  @Get(':id')
  @Bind(Param('id'))
  findOne(id) {
    return this.productService.findOne(id);
  }

  @Get(':id/price-range')
  @Bind(Param('id'))
  findPriceRange(id) {
    return this.productService.findPriceRange(id);
  }

  @Get(':id/price-history')
  @Bind(Param('id'), Query('period'))
  findPriceHistory(id, period) {
    return this.productService.findPriceHistory(id, period);
  }
}
