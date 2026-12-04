import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InternalServiceGuard } from '../common/internal-service.guard';
import { ProfilesController } from './profiles.controller';
import { InternalProfilesController } from './internal-profiles.controller';
import { ProfilesService } from './profiles.service';

@Module({
  imports: [PrismaModule],
  controllers: [ProfilesController, InternalProfilesController],
  providers: [ProfilesService, JwtAuthGuard, InternalServiceGuard],
})
export class ProfilesModule {}
