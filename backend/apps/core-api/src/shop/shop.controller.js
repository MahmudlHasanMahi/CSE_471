import {
  Bind,
  Controller,
  Dependencies,
  Get,
  Param,
  Query,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ShopService } from './shop.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { BindRequest } from '../common/bind-request.decorator.js';

@Controller('shops')
@Dependencies(ShopService)
export class ShopController {
  constructor(shopService) {
    this.shopService = shopService;
  }

  @Get()
  findAll() {
    return this.shopService.findAll();
  }

  @Get('search')
  @Bind(Query('name'))
  searchByName(name) {
    return this.shopService.searchByName(name);
  }

  // GET /shops/:id/products
  // GET /shops/:id/products?product_id=...
  @Get(':id/products')
  @Bind(Param('id'), Query('product_id'))
  findProducts(id, productId) {
    return this.shopService.findProducts(id, productId);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  create(request) {
    return this.shopService.create(request.user, request.body);
  }
}
