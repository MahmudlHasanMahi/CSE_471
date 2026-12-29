import {
  BadRequestException,
  Dependencies,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const CART_INCLUDE = {
  cartProducts: {
    include: { product: true },
    orderBy: { createdAt: 'asc' },
  },
};

function formatCart({ cartProducts, ...cart }) {
  return {
    ...cart,
    products: cartProducts.map(({ product, quantity }) => ({
      ...product,
      quantity,
    })),
  };
}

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
    });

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
      where: { userId },
      include: CART_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });

    return carts.map(formatCart);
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
    });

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
    });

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
        cartProducts: {
          connectOrCreate: {
            where: { cartId_productId: { cartId, productId } },
            create: { productId },
          },
        },
      },
      include: CART_INCLUDE,
    });

    this.logger.log(`Added product ${productId} to Cart ${cartId}`);
    return formatCart(added);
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
      data: { cartProducts: { deleteMany: { productId } } },
      include: CART_INCLUDE,
    });

    this.logger.log(`Removed product ${productId} from Cart ${cartId}`);
    return formatCart(removed);
  }

  async updateQuantity({ userId, cartId, productId, quantity } = {}) {
    if (!userId || !cartId || !productId) {
      throw new BadRequestException('UserID, CartID and ProductID must be specified.');
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new BadRequestException('Quantity must be a whole number, at least 1.');
    }

    return this.prisma.cartProduct.update({
      where: {
        cartId_productId: { cartId, productId },
        cart: { userId },
      },
      data: { quantity },
    });
  }
}
