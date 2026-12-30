import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Dependencies } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CoreProfilesClient } from './core-profiles.client';
import { CoreShopsClient } from './core-shops.client';
import { TokenService } from './token.service';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const NAME_MAX_LENGTH = 120;
const BCRYPT_ROUNDS = 12;
const SELF_REGISTRATION_ROLES = ['member', 'seller'];

@Injectable()
@Dependencies(PrismaService, TokenService, CoreProfilesClient, CoreShopsClient)
export class AuthService {
  constructor(prisma, tokenService, coreProfilesClient, coreShopsClient) {
    this.prisma = prisma;
    this.tokenService = tokenService;
    this.coreProfilesClient = coreProfilesClient;
    this.coreShopsClient = coreShopsClient;
  }

  async register(body, context = {}) {
    const email = this.normalizeEmail(body?.email);
    const password = this.validatePassword(body?.password);
    const name = this.validateName(body?.name);
    const roleName = this.validateRegistrationRole(body?.role);
    const shop =
      roleName === 'seller' ? this.validateShopDetails(body?.shop) : null;

    const existing = await this.prisma.user.findUnique({
      where: { email },
      include: { role: true, passwordCredential: true },
    });

    if (existing) {
      return this.resumePendingRegistration(
        existing,
        password,
        name,
        context,
        roleName,
        shop,
      );
    }

    const role = await this.prisma.role.findUnique({
      where: { name: roleName },
    });
    if (!role) {
      throw new Error(`The "${roleName}" role is not configured`);
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    let user;
    try {
      user = await this.prisma.user.create({
        data: {
          email,
          roleId: role.id,
          status: 'pending',
          passwordCredential: { create: { passwordHash } },
        },
        include: { role: true },
      });
    } catch (error) {
      if (error?.code === 'P2002') {
        const concurrent = await this.prisma.user.findUnique({
          where: { email },
          include: { role: true, passwordCredential: true },
        });
        if (concurrent) {
          return this.resumePendingRegistration(
            concurrent,
            password,
            name,
            context,
            roleName,
            shop,
          );
        }
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }

    return this.completeRegistration(user, name, context, role, shop);
  }

  async resumePendingRegistration(
    user,
    password,
    name,
    context,
    roleName,
    shop,
  ) {
    if (user.status !== 'pending') {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = user.passwordCredential?.passwordHash;
    const passwordValid =
      Boolean(passwordHash) && (await bcrypt.compare(password, passwordHash));

    if (!passwordValid) {
      throw new ConflictException('An account with this email already exists');
    }

    const role = await this.prisma.role.findUnique({
      where: { name: roleName },
    });
    if (!role) {
      throw new Error(`The "${roleName}" role is not configured`);
    }

    return this.completeRegistration(user, name, context, role, shop);
  }

  async completeRegistration(user, name, context, role, shop = null) {
    await this.coreProfilesClient.createProfile({
      id: user.id,
      name,
      email: user.email,
    });

    if (shop) {
      await this.coreShopsClient.createShop({
        ownerId: user.id,
        shop,
      });
    }

    const activeUser = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        status: 'active',
        roleId: role.id,
      },
      include: { role: true },
    });

    return this.createSession(activeUser, context);
  }

  async login(body, context = {}) {
    const email = this.normalizeEmail(body?.email);
    const password = typeof body?.password === 'string' ? body.password : '';

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { role: true, passwordCredential: true },
    });

    const passwordHash = user?.passwordCredential?.passwordHash;
    const passwordValid =
      Boolean(passwordHash) && (await bcrypt.compare(password, passwordHash));

    if (!user || !passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== 'active') {
      throw new ForbiddenException('Unable to login');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.createSession(user, context);
  }

  async refresh(body, context = {}) {
    const refreshToken = this.requireRefreshToken(body?.refreshToken);

    let payload;
    try {
      payload = this.tokenService.verifyRefreshToken(refreshToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { id: payload.jti },
      include: { user: { include: { role: true } } },
    });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const presentedHash = this.tokenService.hashToken(refreshToken);
    if (!this.tokenService.hashesMatch(stored.tokenHash, presentedHash)) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (stored.revokedAt || stored.replacedById) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Refresh token has already been used');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Refresh token has expired');
    }

    if (stored.user.status !== 'active') {
      await this.revokeFamily(stored.familyId);
      throw new ForbiddenException('This account is not active');
    }

    const nextTokenId = this.tokenService.newTokenId();
    const nextRefreshToken = this.tokenService.signRefreshToken({
      userId: stored.userId,
      familyId: stored.familyId,
      tokenId: nextTokenId,
    });

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.refreshToken.create({
          data: {
            id: nextTokenId,
            userId: stored.userId,
            familyId: stored.familyId,
            tokenHash: this.tokenService.hashToken(nextRefreshToken),
            ipAddress: context.ipAddress ?? stored.ipAddress,
            userAgent: context.userAgent ?? stored.userAgent,
            expiresAt: this.tokenService.refreshExpiryDate(),
          },
        });

        const claimed = await tx.refreshToken.updateMany({
          where: { id: stored.id, revokedAt: null, replacedById: null },
          data: { replacedById: nextTokenId },
        });

        if (claimed.count !== 1) {
          throw new Error('REFRESH_TOKEN_REUSED');
        }
      });
    } catch (error) {
      if (error?.message === 'REFRESH_TOKEN_REUSED') {
        await this.revokeFamily(stored.familyId);
        throw new UnauthorizedException('Refresh token has already been used');
      }
      throw error;
    }

    return this.buildTokenResponse(stored.user, nextRefreshToken);
  }

  async logout(body) {
    if (
      typeof body?.refreshToken !== 'string' ||
      body.refreshToken.length === 0
    ) {
      return { success: true };
    }

    const refreshToken = body.refreshToken;

    let payload;
    try {
      payload = this.tokenService.verifyRefreshToken(refreshToken);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { id: payload.jti },
    });

    if (!stored) {
      return { success: true };
    }

    const presentedHash = this.tokenService.hashToken(refreshToken);
    if (!this.tokenService.hashesMatch(stored.tokenHash, presentedHash)) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    await this.revokeFamily(stored.familyId);
    return { success: true };
  }

  async createSession(user, context) {
    const tokenId = this.tokenService.newTokenId();
    const familyId = this.tokenService.newTokenId();
    const refreshToken = this.tokenService.signRefreshToken({
      userId: user.id,
      familyId,
      tokenId,
    });

    await this.prisma.refreshToken.create({
      data: {
        id: tokenId,
        userId: user.id,
        familyId,
        tokenHash: this.tokenService.hashToken(refreshToken),
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        expiresAt: this.tokenService.refreshExpiryDate(),
      },
    });

    return this.buildTokenResponse(user, refreshToken);
  }

  buildTokenResponse(user, refreshToken) {
    return {
      user: this.publicUser(user),
      accessToken: this.tokenService.signAccessToken(user),
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: this.tokenService.accessTtlSeconds,
      refreshExpiresIn: this.tokenService.refreshTtlSeconds,
    };
  }

  publicUser(user) {
    return {
      id: user.id,
      email: user.email,
      status: user.status,
      emailVerifiedAt: user.emailVerifiedAt,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      role: {
        id: user.role.id,
        name: user.role.name,
        permissions: user.role.permissions,
      },
    };
  }

  async revokeFamily(familyId) {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  normalizeEmail(value) {
    if (typeof value !== 'string' || !EMAIL_PATTERN.test(value.trim())) {
      throw new BadRequestException('A valid email address is required');
    }
    return value.trim().toLowerCase();
  }

  validateShopDetails(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new BadRequestException(
        'Shop details are required for seller registration',
      );
    }

    const name = this.requireText(value.name, 'Shop name', 120);
    const address = this.requireText(value.address, 'Shop address', 300);
    const phone = this.requireText(value.phone, 'Shop phone number', 30);
    const category = this.requireText(value.category, 'Shop category', 80);

    return {
      name,
      address,
      location: address,
      phone,
      category,
    };
  }

  requireText(value, label, maxLength) {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new BadRequestException(`${label} is required`);
    }

    const textValue = value.trim();
    if (textValue.length > maxLength) {
      throw new BadRequestException(
        `${label} must be at most ${maxLength} characters`,
      );
    }
    return textValue;
  }

  validateRegistrationRole(value) {
    if (value == null || value === '') return 'member';
    if (typeof value !== 'string') {
      throw new BadRequestException('role must be a string');
    }

    const role = value.trim().toLowerCase();
    if (!SELF_REGISTRATION_ROLES.includes(role)) {
      throw new BadRequestException(
        `role must be one of: ${SELF_REGISTRATION_ROLES.join(', ')}`,
      );
    }
    return role;
  }

  validatePassword(value) {
    if (
      typeof value !== 'string' ||
      value.length < PASSWORD_MIN_LENGTH ||
      value.length > PASSWORD_MAX_LENGTH
    ) {
      throw new BadRequestException(
        `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`,
      );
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

  requireRefreshToken(value) {
    if (typeof value !== 'string' || value.length === 0) {
      throw new BadRequestException('refreshToken is required');
    }
    return value;
  }
}
