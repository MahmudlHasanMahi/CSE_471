import {
  Bind,
  Body,
  Controller,
  Dependencies,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RoutesService } from './routes.service';

@Controller('routes')
@UseGuards(JwtAuthGuard)
@Dependencies(RoutesService)
export class RoutesController {
  constructor(routes) {
    this.routes = routes;
  }

  @Post('plan')
  @Bind(Req(), Body())
  plan(request, body) {
    return this.routes.plan(request.user, body);
  }
}
