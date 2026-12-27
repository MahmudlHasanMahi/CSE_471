import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ShopController } from './shop.controller.js';
import { InternalShopsController } from './internal-shops.controller.js';
import { InternalServiceGuard } from '../common/internal-service.guard.js';
import { ShopService } from './shop.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ShopController, InternalShopsController],
  providers: [ShopService, JwtAuthGuard, InternalServiceGuard],
  exports: [ShopService],
})
export class ShopModule {}
