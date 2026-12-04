import {
  Controller,
  Dependencies,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BindRequest } from '../common/bind-request.decorator';
import { ProfilesService } from './profiles.service';

@Controller('profiles')
@Dependencies(ProfilesService)
export class ProfilesController {
  constructor(profilesService) {
    this.profilesService = profilesService;
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  upsert(request) {
    return this.profilesService.upsertCurrentProfile(request.user, request.body);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @BindRequest()
  me(request) {
    return this.profilesService.getCurrentProfile(request.user);
  }
}
