require('dotenv').config({
  path: require('path').resolve(__dirname, '../../../../.env'),
});

const { PrismaClient } = require('../generated/client');
const CATEGORY_SEEDS = require('./category-seeds');
const PRODUCT_SEEDS = require('./product-seeds');
const SHOP_SEEDS = require('./shop-seeds');

async function seedCategories(prisma) {
  const categories = await Promise.all(
    CATEGORY_SEEDS.map((category) =>
      prisma.category.upsert({
        where: { slug: category.slug },
        update: { name: category.name },
        create: {
          name: category.name,
          slug: category.slug,
          parentId: category.parentId ?? null,
          createdByAi: category.createdByAi ?? false,
        },
      }),
    ),
  );

  return new Map(categories.map((category) => [category.slug, category]));
}

async function seedProducts(prisma, categoryBySlug) {
  let created = 0;
  let skipped = 0;

  for (const seed of PRODUCT_SEEDS) {
    const existing = await prisma.product.findFirst({
      where: { name: seed.name, brand: seed.brand ?? null },
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    const category = categoryBySlug.get(seed.categorySlug);
    if (!category) {
      throw new Error(`Category "${seed.categorySlug}" is not configured`);
    }

    await prisma.product.create({
      data: {
        categoryId: category.id,
        name: seed.name,
        brand: seed.brand ?? null,
        description: seed.description ?? null,
        imageUrl: seed.imageUrl ?? null,
        unit: seed.unit,
        sourcePrice: seed.sourcePrice,
        tags: seed.tags ?? [],
        source: seed.source ?? 'admin',
      },
    });
    created += 1;
  }

  return { created, skipped };
}

async function seedShops(prisma) {
  let created = 0;
  let updated = 0;

  for (const seed of SHOP_SEEDS) {
    const data = {
      name: seed.name,
      shopType: seed.shopType ?? 'physical',
      location: seed.location,
      address: seed.address ?? null,
      latitude: seed.latitude ?? null,
      longitude: seed.longitude ?? null,
      openingHours: seed.openingHours ?? null,
      status: seed.status ?? 'closed',
      origin: seed.origin ?? 'seller',
      isVerified: seed.isVerified ?? false,
    };

    const existing = await prisma.shop.findFirst({
      where: { name: seed.name },
    });

    if (existing) {
      await prisma.shop.update({ where: { id: existing.id }, data });
      updated += 1;
    } else {
      await prisma.shop.create({ data });
      created += 1;
    }
  }

  return { created, updated };
}

async function main() {
  const prisma = new PrismaClient();

  try {
    const categoryBySlug = await seedCategories(prisma);
    console.log(`Seeded ${categoryBySlug.size} categories`);

    const { created, skipped } = await seedProducts(prisma, categoryBySlug);
    console.log(
      `Seeded ${PRODUCT_SEEDS.length} products (${created} created, ${skipped} skipped)`,
    );

    const shops = await seedShops(prisma);
    console.log(
      `Seeded ${SHOP_SEEDS.length} shops (${shops.created} created, ${shops.updated} updated)`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
