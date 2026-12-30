import { BadRequestException, Injectable } from '@nestjs/common';
import { Dependencies } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const NAME_MAX_LENGTH = 120;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
@Dependencies(PrismaService)
export class ProfilesService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  async upsertCurrentProfile(user, body) {
    const name = this.validateName(body?.name);

    return this.prisma.profile.upsert({
      where: { id: user.sub },
      update: { name },
      create: { id: user.sub, name },
    });
  }

  async getCurrentProfile(user) {
    const profile = await this.prisma.profile.findUnique({
      where: { id: user.sub },
    });

    if (!profile) {
      throw new BadRequestException('Profile has not been created yet');
    }

    return profile;
  }

  async createProfileForUser(body) {
    const id = this.validateId(body?.id);
    const name = this.validateName(body?.name);
    const email = this.validateOptionalEmail(body?.email);

    // Only write email when provided so callers omitting it won't wipe an existing value
    const emailField = email !== undefined ? { email } : {};

    return this.prisma.profile.upsert({
      where: { id },
      update: { name, ...emailField },
      create: { id, name, ...emailField },
    });
  }

  validateId(value) {
    if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
      throw new BadRequestException('A valid user id is required');
    }
    return value;
  }

  validateName(value) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestException('Full name is required');
    }

    const name = value.trim();
    if (name.length > NAME_MAX_LENGTH) {
      throw new BadRequestException(
        `Full name must be at most ${NAME_MAX_LENGTH} characters`,
      );
    }

    return name;
  }

  validateOptionalEmail(value) {
    if (value === undefined || value === null) return undefined;
    if (typeof value !== 'string' || !EMAIL_PATTERN.test(value.trim())) {
      throw new BadRequestException('A valid email address is required');
    }
    return value.trim().toLowerCase();
  }
}
