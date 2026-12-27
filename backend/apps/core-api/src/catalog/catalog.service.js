import {
  BadRequestException,
  ConflictException,
  Dependencies,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  associationIds,
  catalogId,
  catalogRecord,
  checkCoordinatePair,
} from './catalog.validation';

const catalogOrder = [{ name: 'asc' }, { id: 'asc' }];
const barcodeCandidate = {
  id: true,
  name: true,
  brand: true,
  variant: true,
  barcode: true,
  isActive: true,
};
const associationDetails = {
  shop: { select: { id: true, name: true, isActive: true } },
  product: { select: { id: true, name: true, isActive: true } },
};
const omitAvailability = {
  status: true,
  lastUpdatedAt: true,
  stockQuantity: true,
  updatedById: true,
};

function duplicate(code, message, candidates, canOverride) {
  return new ConflictException({
    statusCode: 409,
    code,
    message,
    candidates,
    canOverride,
  });
}

function missing(resource, id) {
  return new NotFoundException(`${resource} ${id} not found`);
}

@Injectable()
@Dependencies(PrismaService)
export class CatalogService {
  constructor(prisma) {
    this.prisma = prisma;
  }

  listShops(includeInactive) {
    return this.prisma.shop.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: catalogOrder,
    });
  }

  listProducts(includeInactive) {
    return this.prisma.product.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: catalogOrder,
    });
  }

  async createShop(user, body) {
    const { data, allowDuplicate } = catalogRecord(body, 'shop');
    checkCoordinatePair(data);
    const createdById = catalogId(user.sub, 'Administrator profile ID');
    try {
      return await this.write(async (db) => {
        if (!allowDuplicate) await this.checkShopCandidates(db, data);
        return db.shop.create({
          data: {
            shopType: 'physical',
            ...data,
            createdById,
            status: 'active',
            origin: 'admin',
            isVerified: true,
          },
        });
      });
    } catch (error) {
      if (error.code === 'P2003') {
        throw new ConflictException(
          'The administrator must have a Core profile to create a shop',
        );
      }
      throw error;
    }
  }

  updateShop(rawId, body) {
    const id = catalogId(rawId, 'shopId');
    const { data, allowDuplicate } = catalogRecord(body, 'shop', true);
    return this.write(async (db) => {
      const current = await db.shop.findUnique({ where: { id } });
      if (!current) throw missing('Shop', id);
      const next = { ...current, ...data };
      if (data.latitude !== undefined || data.longitude !== undefined) {
        checkCoordinatePair(next);
      }
      const candidateFieldsChanged =
        next.name !== current.name || next.location !== current.location;
      if (!allowDuplicate && candidateFieldsChanged) {
        await this.checkShopCandidates(db, next, id);
      }
      return db.shop.update({ where: { id }, data });
    });
  }

  deactivateShop(id) {
    return this.deactivate(this.prisma.shop, 'Shop', id);
  }

  createProduct(body) {
    const { data, allowDuplicate } = catalogRecord(body, 'product');
    return this.writeProduct(data.barcode, async (db) => {
      await this.checkBarcode(db, data.barcode);
      if (!allowDuplicate) await this.checkProductCandidates(db, data);
      await this.checkCategory(db, data.categoryId);
      return db.product.create({
        data: { sourcePrice: 0, ...data, source: 'admin' },
      });
    });
  }

  updateProduct(rawId, body) {
    const id = catalogId(rawId, 'productId');
    const { data, allowDuplicate } = catalogRecord(body, 'product', true);
    return this.writeProduct(data.barcode, async (db) => {
      const current = await db.product.findUnique({ where: { id } });
      if (!current) throw missing('Product', id);
      const next = { ...current, ...data };
      if (next.barcode !== current.barcode)
        await this.checkBarcode(db, next.barcode, id);
      const candidateFieldsChanged =
        next.name !== current.name || next.brand !== current.brand;
      if (!allowDuplicate && candidateFieldsChanged) {
        await this.checkProductCandidates(db, next, id);
      }
      if (next.categoryId !== current.categoryId)
        await this.checkCategory(db, next.categoryId);
      return db.product.update({ where: { id }, data });
    });
  }

  deactivateProduct(id) {
    return this.deactivate(this.prisma.product, 'Product', id);
  }

  listAssociations(includeInactive, shopId, productId) {
    const where = includeInactive
      ? {}
      : {
          isActive: true,
          shop: { isActive: true },
          product: { isActive: true },
        };
    if (shopId !== undefined) where.shopId = catalogId(shopId, 'shopId');
    if (productId !== undefined)
      where.productId = catalogId(productId, 'productId');
    return this.prisma.shopProduct.findMany({
      where,
      include: associationDetails,
      omit: omitAvailability,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
  }

  associate(body) {
    const { shopId, productId } = associationIds(body);
    return this.write(
      async (db) => {
        const shop = await db.shop.findUnique({
          where: { id: shopId },
          select: { isActive: true },
        });
        const product = await db.product.findUnique({
          where: { id: productId },
          select: { isActive: true },
        });
        if (!shop) throw missing('Shop', shopId);
        if (!product) throw missing('Product', productId);
        if (!shop.isActive || !product.isActive) {
          throw new ConflictException(
            'The shop and product must both be active',
          );
        }

        const pair = { shopId, productId };
        return db.shopProduct.upsert({
          where: { shopId_productId: pair },
          create: pair,
          update: { isActive: true },
          omit: omitAvailability,
        });
      },
      { retryUnique: true },
    );
  }

  deactivateAssociation(id) {
    return this.deactivate(this.prisma.shopProduct, 'Association', id, {
      omit: omitAvailability,
    });
  }

  async deactivate(model, resource, rawId, options = {}) {
    const id = catalogId(rawId, `${resource} ID`);
    try {
      return await model.update({
        where: { id },
        data: { isActive: false },
        ...options,
      });
    } catch (error) {
      if (error.code === 'P2025') throw missing(resource, id);
      throw error;
    }
  }

  async checkShopCandidates(db, { name, location }, exceptId = null) {
    const candidates = await db.$queryRaw`
      SELECT id, name, location, address, is_active AS "isActive"
      FROM shops
      WHERE catalog_match_key(name) = catalog_match_key(${name})
        AND catalog_match_key(location) = catalog_match_key(${location})
        AND id IS DISTINCT FROM ${exceptId}::uuid
      ORDER BY is_active DESC, id
      LIMIT 10
    `;
    if (candidates.length) {
      throw duplicate(
        'SHOP_DUPLICATE_CANDIDATES',
        'Shops with the same name and location already exist',
        candidates,
        true,
      );
    }
  }

  async checkProductCandidates(db, { name, brand }, exceptId = null) {
    const candidates = await db.$queryRaw`
      SELECT id, name, brand, variant, barcode, is_active AS "isActive"
      FROM products
      WHERE catalog_match_key(name) = catalog_match_key(${name})
        AND catalog_match_key(brand) = catalog_match_key(${brand ?? null})
        AND id IS DISTINCT FROM ${exceptId}::uuid
      ORDER BY is_active DESC, id
      LIMIT 10
    `;
    if (candidates.length) {
      throw duplicate(
        'PRODUCT_DUPLICATE_CANDIDATES',
        'Products with the same name and brand already exist',
        candidates,
        true,
      );
    }
  }

  async checkBarcode(db, barcode, exceptId = null) {
    if (!barcode) return;
    const match = await db.product.findUnique({
      where: { barcode },
      select: barcodeCandidate,
    });
    if (match && match.id !== exceptId) {
      throw duplicate(
        'PRODUCT_BARCODE_CONFLICT',
        'This barcode already belongs to a product',
        [match],
        false,
      );
    }
  }

  async checkCategory(db, id) {
    if (
      !(await db.category.findUnique({ where: { id }, select: { id: true } }))
    ) {
      throw new BadRequestException(
        'categoryId does not identify an existing category',
      );
    }
  }

  async writeProduct(barcode, operation) {
    try {
      return await this.write(operation);
    } catch (error) {
      if (error.code === 'P2002' && barcode) {
        // A concurrent request can claim the barcode after the preliminary check.
        const match = await this.prisma.product.findUnique({
          where: { barcode },
          select: barcodeCandidate,
        });
        throw duplicate(
          'PRODUCT_BARCODE_CONFLICT',
          'This barcode already belongs to a product',
          match ? [match] : [],
          false,
        );
      }
      if (error.code === 'P2003') {
        throw new BadRequestException(
          'categoryId does not identify an existing category',
        );
      }
      throw error;
    }
  }

  async write(operation, { retryUnique = false } = {}) {
    // Keep the candidate lookup and write in the same transaction so concurrent
    // admin requests cannot both create unchecked candidates.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: 'Serializable',
        });
      } catch (error) {
        if (error.code !== 'P2034' && !(retryUnique && error.code === 'P2002'))
          throw error;
      }
    }
    throw new ConflictException(
      'The catalog changed during this request. Please retry.',
    );
  }
}
