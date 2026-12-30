import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { WatchController } from './watch.controller.js';
import { WatchService } from './watch.service.js';

// Bundles the watch feature's controller and service into a single NestJS module
@Module({
  // Gives WatchService access to PrismaService for database queries
  imports: [PrismaModule],
  // Registers the /watches HTTP routes handled by WatchController
  controllers: [WatchController],
  // Registers WatchService so NestJS can inject it into WatchController
  providers: [WatchService],
  // Exposes WatchService to other modules (e.g. the post module)
  // so they can import WatchModule and call findMatchingWatches()
  exports: [WatchService],
})
export class WatchModule {}
