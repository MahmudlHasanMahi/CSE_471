import {
  Bind,
  Controller,
  Dependencies,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UnitPricesService } from './unit-prices.service';

@Controller('unit-prices')
@UseGuards(JwtAuthGuard)
@Dependencies(UnitPricesService)
export class UnitPricesController {
  constructor(unitPrices) {
    this.unitPrices = unitPrices;
  }

  @Get()
  @Bind(Query('productId'), Query('shopId'))
  compare(productId, shopId) {
    return this.unitPrices.compare({ productId, shopId });
  }
}
