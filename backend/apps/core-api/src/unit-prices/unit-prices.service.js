import {
  BadRequestException,
  Dependencies,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/client';
import { catalogId } from '../catalog/catalog.validation';
import { PrismaService } from '../prisma/prisma.service';
import { activeRegisteredShop } from '../shop/active-registered-shop';

const units = new Map([
  ['g', { standard: 'kg', scale: 1000 }],
  ['kg', { standard: 'kg', scale: 1 }],
  ['1 g', { standard: 'kg', scale: 1000 }],
  ['1 kg', { standard: 'kg', scale: 1 }],
  ['ml', { standard: 'l', scale: 1000 }],
  ['l', { standard: 'l', scale: 1 }],
  ['1 ml', { standard: 'l', scale: 1000 }],
  ['1 l', { standard: 'l', scale: 1 }],
  ['piece', { standard: 'pcs', scale: 1 }],
  ['pc', { standard: 'pcs', scale: 1 }],
  ['1 piece', { standard: 'pcs', scale: 1 }],
  ['pcs', { standard: 'pcs', scale: 1 }],
]);

const productFields = {
  id: true,
  name: true,
  brand: true,
  variant: true,
  barcode: true,
  packageQuantity: true,
  unit: true,
  category: { select: { id: true, name: true } },
};

function unitFor(value) {
  return units.get(value?.trim().toLowerCase());
}

@Injectable()
@Dependencies(PrismaService)
export class UnitPricesService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  async compare({ productId, shopId } = {}) {
    if (productId === undefined) {
      throw new BadRequestException('productId is required');
    }
    const productFilter = { productId: catalogId(productId, 'productId') };
    const shopFilter = { ...activeRegisteredShop };
    if (shopId !== undefined) shopFilter.id = catalogId(shopId, 'shopId');

    const product = await this.prisma.product.findUnique({
      where: { id: productFilter.productId, isActive: true },
      select: productFields,
    });
    if (!product) throw new NotFoundException('Active product not found');

    const unit = unitFor(product.unit)?.standard;
    if (!unit) {
      throw new BadRequestException(
        'Product unit must be g, kg, ml, l, or pcs for a unit price comparison',
      );
    }

    const matchingPost = { items: { some: productFilter } };
    const shops = await this.prisma.shop.findMany({
      // Keep an explicitly selected shop even when it has no price reports.
      where: shopFilter.id
        ? shopFilter
        : {
            ...shopFilter,
            OR: [
              { posts: { some: matchingPost } },
              {
                shopProducts: {
                  some: { productId: productFilter.productId, isActive: true },
                },
              },
            ],
          },
      select: {
        id: true,
        name: true,
        location: true,
        address: true,
        shopType: true,
        posts: {
          where: matchingPost,
          orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
          take: 1,
          select: {
            id: true,
            date: true,
            items: {
              where: productFilter,
              orderBy: { id: 'asc' },
              take: 1,
              select: {
                id: true,
                sizeValue: true,
                sizeUnit: true,
                price: true,
              },
            },
          },
        },
        shopProducts: {
          where: { productId: productFilter.productId, isActive: true },
          take: 1,
          select: { id: true, price: true, updatedAt: true },
        },
      },
    });
    if (shopId !== undefined && shops.length === 0) {
      throw new NotFoundException('Active registered shop not found');
    }

    const rows = [];
    const excluded = [];
    for (const {
      posts: [post] = [],
      shopProducts: [listing] = [],
      ...shop
    } of shops) {
      const item = post?.items[0];
      if (!item && listing?.price == null) continue;

      const reported = {
        postId: post?.id ?? null,
        postItemId: item?.id ?? null,
        date: post?.date?.toISOString().slice(0, 10) ??
          listing?.updatedAt?.toISOString().slice(0, 10) ?? null,
        packageQuantity: item
          ? Number(item.sizeValue)
          : Number(product.packageQuantity ?? 1),
        packageUnit: item?.sizeUnit ?? product.unit,
        packagePrice: item ? Number(item.price) : Number(listing.price),
      };
      const conversion = unitFor(reported.packageUnit);
      if (!conversion || conversion.standard !== unit) {
        excluded.push({ shop, reported, reason: 'INCOMPATIBLE_PACKAGE_UNIT' });
        continue;
      }
      if (!(reported.packageQuantity > 0) || !(reported.packagePrice >= 0)) {
        excluded.push({
          shop,
          reported,
          reason: 'INVALID_PACKAGE_QUANTITY_OR_PRICE',
        });
        continue;
      }

      // Both purchase reports and active shop listings store a package price.
      const unitPrice = new Prisma.Decimal(reported.packagePrice)
        .times(conversion.scale)
        .dividedBy(reported.packageQuantity)
        .toNumber();
      rows.push({
        shop,
        reported,
        packageQuantity: reported.packageQuantity,
        packageUnit: reported.packageUnit,
        reportedPrice: reported.packagePrice,
        reportedAt: reported.date,
        standardUnit: unit,
        unitPrice,
      });
    }

    rows.sort(
      (a, b) => a.unitPrice - b.unitPrice || a.shop.id.localeCompare(b.shop.id),
    );
    return {
      product,
      unit,
      rows,
      items: rows,
      best: rows[0] ?? null,
      excluded,
    };
  }
}
