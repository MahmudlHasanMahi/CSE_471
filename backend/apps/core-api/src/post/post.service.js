import {
  BadRequestException,
  Dependencies,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductService } from '../product/product.service';
import { ShopService } from '../shop/shop.service';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

@Injectable()
@Dependencies(PrismaService, ShopService, ProductService)
export class PostService {
  constructor(prisma, shopService, productService) {
    this.prisma = prisma;
    this.shopService = shopService;
    this.productService = productService;
  }

  findAll() {
    return this.prisma.post.findMany({
      orderBy: { createdAt: 'desc' },
      include: { items: true, shop: true },
    });
  }

  // All purchase posts of the signed-in user, by purchase date
  findMine(user, order) {
    if (!user?.sub) {
      throw new BadRequestException('A signed-in user is required');
    }

    const direction = order === 'asc' ? 'asc' : 'desc';

    return this.prisma.post.findMany({
      where: { userId: user.sub },
      orderBy: [{ date: direction }, { createdAt: direction }],
      include: { items: true, shop: true },
    });
  }

  async findOne(id) {
    const post = await this.prisma.post.findUnique({
      where: { id },
      include: { items: true, shop: true },
    });
    if (!post) throw new NotFoundException(`Post ${id} not found`);
    return post;
  }

  async create(user, dto = {}) {
    if (!user?.sub) {
      throw new BadRequestException('A signed-in user is required');
    }

    const date = this.parseDate(dto.date);
    const items = await this.buildItems(dto.items);
    const total = this.sumItems(items);
    const shop = await this.shopService.resolveShop(user, dto.shop);

    // new purchase post and shoplisting are done in one transaction
    return this.prisma.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          userId: user.sub,
          shopId: shop.id,
          date,
          notes: this.parseNotes(dto.notes),
          location: shop.location,
          total,
          items: { create: items },
        },
        include: { items: true, shop: true },
      });

      await this.addShopListings(tx, post);
      return post;
    });
  }

  addShopListings(tx, post) {
    const productIds = new Set(
      post.items.map((item) => item.productId).filter(Boolean),
    );

    return tx.shopProductTemp.createMany({
      data: [...productIds].map((productId) => ({
        shopId: post.shopId,
        productId,
      })),
      skipDuplicates: true,
    });
  }

  async update(id, dto = {}) {
    const existing = await this.findOne(id);

    const shop = dto.shop
      ? await this.shopService.resolveShop({ sub: existing.userId }, dto.shop)
      : null;

    const items = Array.isArray(dto.items)
      ? await this.buildItems(dto.items)
      : null;
    const total = items ? this.sumItems(items) : undefined;

    return this.prisma.$transaction(async (tx) => {
      const post = await tx.post.update({
        where: { id },
        data: {
          ...(dto.date !== undefined ? { date: this.parseDate(dto.date) } : {}),
          ...(dto.notes !== undefined
            ? { notes: this.parseNotes(dto.notes) }
            : {}),
          ...(shop ? { location: shop.location, shopId: shop.id } : {}),
          ...(total !== undefined ? { total } : {}),
          ...(items ? { items: { deleteMany: {}, create: items } } : {}),
        },
        include: { items: true, shop: true },
      });

      await this.addShopListings(tx, post);
      return post;
    });
  }

  async remove(id) {
    await this.findOne(id); // throws 404 if missing
    await this.prisma.post.delete({ where: { id } });
    return { deleted: true };
  }

  parseDate(value) {
    if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
      throw new BadRequestException('A valid date (YYYY-MM-DD) is required');
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('A valid date (YYYY-MM-DD) is required');
    }
    return date;
  }

  parseNotes(value) {
    return typeof value === 'string' && value.trim() !== ''
      ? value.trim()
      : 'None';
  }

  async buildItems(items) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new BadRequestException('At least one item is required');
    }

    const prepared = items.map((raw) => {
      const item = raw ?? {};
      const qty = this.positiveNumber(item.qty, 'Quantity');
      const price = this.nonNegativeNumber(item.price, 'Unit price');

      return {
        productId: item.productId,
        name: this.requiredText(item.name, 'Product name'),
        category: this.requiredText(item.category, 'Category'),
        sizeValue: this.nonNegativeNumber(item.sizeValue ?? 0, 'Package size'),
        sizeUnit: this.optionalText(item.sizeUnit) || 'kg',
        qty,
        price,
        total: qty * price,
      };
    });

    const built = [];
    for (const item of prepared) {
      const product = await this.productService.resolveForPostItem(item);
      built.push({ ...item, productId: product.id });
    }

    return built;
  }

  sumItems(items) {
    return items.reduce((sum, item) => sum + item.total, 0);
  }

  requiredText(value, label) {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new BadRequestException(`${label} is required`);
    }
    return value.trim();
  }

  optionalText(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  positiveNumber(value, label) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) {
      throw new BadRequestException(`${label} must be a positive number`);
    }
    return number;
  }

  nonNegativeNumber(value, label) {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) {
      throw new BadRequestException(`${label} must be a non-negative number`);
    }
    return number;
  }
}
