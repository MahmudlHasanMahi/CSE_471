import {
  Bind,
  Controller,
  Dependencies,
  Get,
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

  @Get('search')
  @UseGuards(JwtAuthGuard)
  @Bind(Query('name'))
  searchByName(name) {
    return this.shopService.searchByName(name);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  create(request) {
    return this.shopService.create(request.user, request.body);
  }
}
