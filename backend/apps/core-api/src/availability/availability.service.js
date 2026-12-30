import {
  BadRequestException,
  ConflictException,
  Dependencies,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AvailabilityStatus } from '../../generated/client';
import { catalogId } from '../catalog/catalog.validation';
import { PrismaService } from '../prisma/prisma.service';

const statuses = Object.values(AvailabilityStatus);
const maxStockQuantity = 2_147_483_647; // PostgreSQL integer maximum.

const availabilityFields = {
  id: true,
  shopId: true,
  productId: true,
  status: true,
  lastUpdatedAt: true,
  stockQuantity: true,
};
const listDetails = {
  shop: { select: { id: true, name: true, location: true } },
  product: { select: { id: true, name: true, brand: true, variant: true } },
};
const latestFirst = [
  { lastUpdatedAt: { sort: 'desc', nulls: 'last' } },
  { id: 'asc' },
];

function requireManager(user) {
  if (user?.role !== 'admin' && user?.role !== 'seller') {
    throw new ForbiddenException('Administrator or seller access is required');
  }
}

function activeAssociations({ productId, shopId } = {}, ownerId) {
  const where = {
    isActive: true,
    shop: { isActive: true },
    product: { isActive: true },
  };
  if (productId !== undefined)
    where.productId = catalogId(productId, 'productId');
  if (shopId !== undefined) where.shopId = catalogId(shopId, 'shopId');
  if (ownerId !== undefined) where.shop.ownerId = ownerId;
  return where;
}

function readObservation(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new BadRequestException('A JSON object is required');
  }
  for (const field of Object.keys(body)) {
    if (field !== 'status' && field !== 'stockQuantity') {
      throw new BadRequestException(`Unknown field ${field}`);
    }
  }
  const { status, stockQuantity = null } = body;
  if (!statuses.includes(status)) {
    throw new BadRequestException(
      `status must be one of ${statuses.join(', ')}`,
    );
  }
  if (
    stockQuantity !== null &&
    (!Number.isInteger(stockQuantity) ||
      stockQuantity < 0 ||
      stockQuantity > maxStockQuantity)
  ) {
    throw new BadRequestException(
      `stockQuantity must be an integer from 0 to ${maxStockQuantity} or null`,
    );
  }
  if (stockQuantity !== null && (status === 'out_of_stock') !== (stockQuantity === 0)) {
    throw new BadRequestException('Use zero for out of stock or a positive quantity for available stock.');
  }
  return { status, stockQuantity };
}

@Injectable()
@Dependencies(PrismaService)
export class AvailabilityService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  list(filters) {
    return this.prisma.shopProduct.findMany({
      where: activeAssociations(filters),
      select: { ...availabilityFields, ...listDetails },
      orderBy: latestFirst,
    });
  }

  listForManagement(user, filters) {
    requireManager(user);
    const ownerId =
      user.role === 'seller' ? catalogId(user.sub, 'Profile ID') : undefined;
    return this.prisma.shopProduct.findMany({
      where: activeAssociations(filters, ownerId),
      select: { ...availabilityFields, ...listDetails, updatedById: true },
      orderBy: latestFirst,
    });
  }

  async update(user, rawId, body) {
    requireManager(user);
    const id = catalogId(rawId, 'Association ID');
    const updatedById = catalogId(user.sub, 'Profile ID');
    const ownerId = user.role === 'seller' ? updatedById : undefined;
    const observation = readObservation(body);
    const data = {
      ...observation,
      // Keep the legacy seller-inventory fields in sync with Module 2's
      // canonical observation so every product and customer view agrees.
      inStock: observation.status !== 'out_of_stock',
      stockQty: observation.stockQuantity,
      lastUpdatedAt: new Date(),
      updatedById,
    };

    try {
      // Include ownership and active flags in the write predicate itself.
      const [updated] = await this.prisma.shopProduct.updateManyAndReturn({
        where: { id, ...activeAssociations({}, ownerId) },
        data,
        select: { ...availabilityFields, updatedById: true },
      });
      if (updated) return updated;
    } catch (error) {
      if (error.code === 'P2003') {
        throw new ConflictException(
          'A Core profile is required to update stock',
        );
      }
      throw error;
    }

    if (ownerId !== undefined) {
      const association = await this.prisma.shopProduct.findUnique({
        where: { id },
        select: { shop: { select: { ownerId: true } } },
      });
      if (association && association.shop.ownerId !== ownerId) {
        throw new ForbiddenException(
          'Sellers can update stock only for their own shops',
        );
      }
    }
    throw new NotFoundException('Active shop-product association not found');
  }
}
