import { ForbiddenException, Injectable } from '@nestjs/common';

@Injectable()
export class AdminGuard {
  canActivate(context) {
    const { user } = context.switchToHttp().getRequest();
    if (user?.role !== 'admin') {
      throw new ForbiddenException('Administrator access is required');
    }
    return true;
  }
}
