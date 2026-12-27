import {
  Bind,
  Body,
  Controller,
  Dependencies,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AvailabilityService } from './availability.service';

@Controller('availability')
@UseGuards(JwtAuthGuard)
@Dependencies(AvailabilityService)
export class AvailabilityController {
  constructor(availability) {
    this.availability = availability;
  }

  @Get()
  @Bind(Query('productId'), Query('shopId'))
  list(productId, shopId) {
    return this.availability.list({ productId, shopId });
  }

  @Get('manage')
  @Bind(Req(), Query('productId'), Query('shopId'))
  listForManagement(request, productId, shopId) {
    return this.availability.listForManagement(request.user, {
      productId,
      shopId,
    });
  }

  @Patch('manage/:id')
  @Bind(Req(), Param('id'), Body())
  update(request, id, body) {
    return this.availability.update(request.user, id, body);
  }
}
