import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { CoreProfilesClient } from './core-profiles.client';
import { CoreShopsClient } from './core-shops.client';
import { JwtAuthGuard } from './jwt-auth.guard';
import { TokenService } from './token.service';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    JwtAuthGuard,
    CoreProfilesClient,
    CoreShopsClient,
  ],
  exports: [AuthService, TokenService, JwtAuthGuard],
})
export class AuthModule {}
