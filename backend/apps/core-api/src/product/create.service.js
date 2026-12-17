import {
  BadRequestException,
  Dependencies,
  Injectable,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CheckService } from './check.service.js';
import { EnrichService } from './enrich.service.js';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// source_price is Decimal(10, 2): up to 8 digits before the point, 2 after.
const MAX_PRICE = 99999999.99;

@Injectable()
@Dependencies(PrismaService, CheckService, EnrichService)
export class CreateService {
  logger = new Logger(CreateService.name);

  constructor(prisma, checkService, enrichService) {
    this.prisma = prisma;
    this.checkService = checkService;
    this.enrichService = enrichService;
  }

  async createProduct({
    name,
    price,
    unit,
    source,
    checked = false,
    category = null,
  } = {}) {
    // ---- Validate input before spending any AI calls ----
    const productName = typeof name === 'string' ? name.trim() : '';
    if (!productName) throw new BadRequestException('name is required');

    const sourcePrice =
      typeof price === 'string' ? Number(price.trim() || NaN) : price;
    if (
      typeof sourcePrice !== 'number' ||
      !Number.isFinite(sourcePrice) ||
      sourcePrice < 0 ||
      sourcePrice > MAX_PRICE
    ) {
      throw new BadRequestException('price must be a valid non-negative number');
    }
    // Round to 2 decimals so float noise (e.g. 0.30000000000000004) never reaches the DB.
    const roundedPrice = Math.round(sourcePrice * 100) / 100;

    const productUnit = typeof unit === 'string' ? unit.trim().toLowerCase() : '';
    if (!productUnit) throw new BadRequestException('unit is required');

    const productSource = typeof source === 'string' ? source.trim() : '';
    if (!productSource) throw new BadRequestException('source is required');

    const isChecked = checked ?? false;
    if (typeof isChecked !== 'boolean') {
      throw new BadRequestException('checked must be a boolean');
    }

    // ---- Work out the category (and skip or run the duplicate check) ----
    let categoryId;

    if (isChecked) {
      categoryId = await this.resolveCategory(category);
    } else {
      const result = await this.checkService.check(productName);
      if (!result.unique) {
        return {
          created: false,
          message: 'AI checker says product is not new.',
          productId: result.productId,
        };
      }
      categoryId = result.categoryId;
    }

    // ---- Generate name, brand and tags, then insert ----
    const info = await this.enrichService.enrich(productName);

    const product = await this.prisma.product.create({
      data: {
        categoryId,
        name: info.name,
        brand: info.brand,
        unit: productUnit,
        tags: info.tags,
        source: productSource,
        sourcePrice: roundedPrice,
      },
    });

    this.logger.log(`Created product ${product.id} (${product.name})`);
    return { created: true, product };
  }

  async resolveCategory(category) {
    const id = typeof category === 'string' ? category.trim() : '';
    if (!id) {
      throw new BadRequestException('category is required when checked is true');
    }
    // A malformed uuid would make Prisma throw a 500, so reject it here.
    if (!UUID_RE.test(id)) {
      throw new BadRequestException('category must be a valid category id');
    }

    const found = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new BadRequestException('Category not found');

    return found.id;
  }
}
