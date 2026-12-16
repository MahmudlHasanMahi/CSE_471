import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ShopController } from './shop.controller.js';
import { ShopService } from './shop.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ShopController],
  providers: [ShopService, JwtAuthGuard],
  exports: [ShopService],
})
export class ShopModule {}
