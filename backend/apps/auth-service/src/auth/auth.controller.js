import {
  Controller,
  Dependencies,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { BindRequest } from './bind-request.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import {
  clearAuthCookies,
  readCookie,
  REFRESH_COOKIE,
  setAuthCookies,
} from './cookies';

function requestContext(request) {
  return {
    ipAddress: request.ip,
    userAgent: request.headers['user-agent'],
  };
}

function sessionBody(session) {
  return {
    user: session.user,
    tokenType: session.tokenType,
    expiresIn: session.expiresIn,
  };
}

@Controller('auth')
@Dependencies(AuthService)
export class AuthController {
  constructor(authService) {
    this.authService = authService;
  }

  @Post('register')
  @BindRequest()
  async register(request) {
    const session = await this.authService.register(
      request.body,
      requestContext(request),
    );
    setAuthCookies(request.res, session);
    return sessionBody(session);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @BindRequest()
  async login(request) {
    const session = await this.authService.login(
      request.body,
      requestContext(request),
    );
    setAuthCookies(request.res, session);
    return sessionBody(session);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @BindRequest()
  async refresh(request) {
    const refreshToken =
      readCookie(request, REFRESH_COOKIE) ?? request.body?.refreshToken;

    const session = await this.authService.refresh(
      { ...request.body, refreshToken },
      requestContext(request),
    );
    setAuthCookies(request.res, session);
    return sessionBody(session);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @BindRequest()
  async logout(request) {
    const refreshToken =
      readCookie(request, REFRESH_COOKIE) ?? request.body?.refreshToken;

    try {
      return await this.authService.logout({ refreshToken });
    } finally {
      clearAuthCookies(request.res);
    }
  }
}
