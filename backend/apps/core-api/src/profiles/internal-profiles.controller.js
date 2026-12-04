import { Controller, Dependencies, Post, UseGuards } from '@nestjs/common';
import { BindRequest } from '../common/bind-request.decorator';
import { InternalServiceGuard } from '../common/internal-service.guard';
import { ProfilesService } from './profiles.service';

@Controller('internal/profiles')
@Dependencies(ProfilesService)
export class InternalProfilesController {
  constructor(profilesService) {
    this.profilesService = profilesService;
  }

  @Post()
  @UseGuards(InternalServiceGuard)
  @BindRequest()
  create(request) {
    return this.profilesService.createProfileForUser(request.body);
  }
}
