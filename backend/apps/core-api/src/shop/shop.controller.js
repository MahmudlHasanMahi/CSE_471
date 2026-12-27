import {
  Bind,
  Controller,
  Dependencies,
  Get,
  Param,
  Patch,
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
  @UseGuards(JwtAuthGuard)
  findAll() {
    return this.shopService.findAll();
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  findMine(request) {
    return this.shopService.findMine(request.user);
  }

  @Get('search')
  @UseGuards(JwtAuthGuard)
  @Bind(Query('name'))
  searchByName(name) {
    return this.shopService.searchByName(name);
  }

  // GET /shops/nearby?lat=23.78&lng=90.40&km=1[&product_id=...]
  @Get('nearby')
  @Bind(Query('lat'), Query('lng'), Query('km'), Query('product_id'))
  findNearby(lat, lng, km, productId) {
    return this.shopService.findNearby(lat, lng, km, productId);
  }

  // GET /shops/:id/products
  // GET /shops/:id/products?product_id=...
  @Get(':id/products')
  @Bind(Param('id'), Query('product_id'))
  findProducts(id, productId) {
    return this.shopService.findProducts(id, productId);
  }

  // GET /shops/:id/products/manage — seller inventory for an owned shop
  @Get(':id/products/manage')
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  findSellerProducts(request) {
    return this.shopService.findSellerProducts(request.user, request.params.id);
  }

  @Post(':id/products')
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  addProduct(request) {
    return this.shopService.addProduct(
      request.user,
      request.params.id,
      request.body,
    );
  }

  @Patch(':id/products/:listingId')
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  updateProduct(request) {
    return this.shopService.updateProduct(
      request.user,
      request.params.id,
      request.params.listingId,
      request.body,
    );
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  create(request) {
    return this.shopService.create(request.user, request.body);
  }
}
