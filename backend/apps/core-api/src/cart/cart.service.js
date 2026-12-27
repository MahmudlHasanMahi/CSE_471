import {
  BadRequestException,
  Dependencies,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
@Dependencies(PrismaService)
export class CartService {
  logger = new Logger(CartService.name);

  constructor(prisma) {
    this.prisma = prisma;
  }

  async createCart({
    userId,
    name,
  } = {}) {
    if (!userId) {
      throw new BadRequestException(
        "UserID must be specified.",
      );
    }

    const created = await this.prisma.cart.create({
      data: { userId: userId, name: name },
    })

    this.logger.log(`Created Cart ${created.id}`);
    return created;
  }

  async listCart({
    userId,
  } = {}) {
    if (!userId) {
      throw new BadRequestException(
        "UserID must be specified.",
      );
    }

    const carts = await this.prisma.cart.findMany({
      where: { userId: userId },
      include: { products: true },
      orderBy: { createdAt: 'desc' },
    })

    return carts;
  }

  async renameCart({
    userId,
    cartId,
    name,
  } = {}) {
    if (!userId) {
      throw new BadRequestException(
        "UserID must be specified.",
      );
    }
    if (!cartId) {
      throw new BadRequestException(
        "CartID must be specified.",
      );
    }
    if (!name) {
      throw new BadRequestException(
        "Name cannot be null",
      );
    }

    const renamed = await this.prisma.cart.update({
      where: { id: cartId, userId: userId },
      data: { name: name },
    })

    this.logger.log(`Renamed Cart ${cartId}`);
    return renamed;
  }

  async deleteCart({
    userId,
    cartId,
  } = {}) {
    if (!userId) {
      throw new BadRequestException(
        "UserID must be specified.",
      );
    }
    if (!cartId) {
      throw new BadRequestException(
        "CartID must be specified.",
      );
    }

    const deleted = await this.prisma.cart.delete({
      where: { userId: userId, id: cartId },
    })

    this.logger.log(`Deleted Cart ${cartId}`);
    return deleted;
  }

  async addToCart({
    userId,
    cartId,
    productId,
  } = {}) {
    if (!userId) {
      throw new BadRequestException(
        "UserID must be specified.",
      );
    }
    if (!cartId) {
      throw new BadRequestException(
        "CartID must be specified.",
      );
    }
    if (!productId) {
      throw new BadRequestException(
        "ProductID must be specified.",
      );
    }

    const added = await this.prisma.cart.update({
      where: { userId: userId, id: cartId },
      data: {
        products: { connect: {id: productId}}
      },
      include: { products: true },
    })

    this.logger.log(`Added product ${productId} to Cart ${cartId}`);
    return added;
  }

  async removeFromCart({
    userId,
    cartId,
    productId,
  } = {}) {
    if (!userId) {
      throw new BadRequestException(
        "UserID must be specified.",
      );
    }
    if (!cartId) {
      throw new BadRequestException(
        "CartID must be specified.",
      );
    }
    if (!productId) {
      throw new BadRequestException(
        "ProductID must be specified.",
      );
    }

    const removed = await this.prisma.cart.update({
      where: { userId: userId, id: cartId },
      data: {
        products: { disconnect: {id: productId}}
      },
      include: { products: true },
    })

    this.logger.log(`Removed product ${productId} from Cart ${cartId}`);
    return removed;
  }
}
