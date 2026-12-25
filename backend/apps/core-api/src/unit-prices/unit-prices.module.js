import { Module } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { UnitPricesController } from './unit-prices.controller';
import { UnitPricesService } from './unit-prices.service';

@Module({
  imports: [PrismaModule],
  controllers: [UnitPricesController],
  providers: [UnitPricesService, JwtAuthGuard],
})
export class UnitPricesModule {}
