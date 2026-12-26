import { Controller, Dependencies, Post, UseGuards } from '@nestjs/common';
import { BindRequest } from '../common/bind-request.decorator';
import { InternalServiceGuard } from '../common/internal-service.guard';
import { ShopService } from './shop.service';

@Controller('internal/shops')
@Dependencies(ShopService)
export class InternalShopsController {
  constructor(shopService) {
    this.shopService = shopService;
  }

  @Post()
  @UseGuards(InternalServiceGuard)
  @BindRequest()
  create(request) {
    return this.shopService.createForOwner(
      request.body?.ownerId,
      request.body?.shop,
    );
  }
}
