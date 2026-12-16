require('dotenv').config({
  path: require('path').resolve(__dirname, '../../../../.env'),
});

const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('../generated/client');
const CATEGORY_SEEDS = require('./category-seeds');

async function main() {
  const prisma = new PrismaClient();

  try {
    const categories = await prisma.category.findMany();
    const slugById = new Map(categories.map((c) => [c.id, c.slug]));

    const products = await prisma.product.findMany({
      orderBy: [{ name: 'asc' }],
    });

    // seed.js identifies a product by (name, brand), so keep one row per pair
    const seen = new Set();
    const seeds = [];
    let duplicates = 0;

    for (const p of products) {
      const key = `${p.name}|${p.brand ?? ''}`;
      if (seen.has(key)) {
        duplicates += 1;
        continue;
      }
      seen.add(key);

      const seed = {
        categorySlug: slugById.get(p.categoryId),
        name: p.name,
        brand: p.brand,
        description: p.description,
        imageUrl: p.imageUrl,
        sourcePrice: Number(p.sourcePrice), // Prisma returns Decimal objects
        unit: p.unit,
        tags: p.tags,
        source: p.source,
      };

      // drop nulls so the file stays compact; seed.js defaults them back to null
      seeds.push(
        Object.fromEntries(Object.entries(seed).filter(([, v]) => v !== null)),
      );
    }

    // seed.js throws if a product's category isn't in CATEGORY_SEEDS
    const known = new Set(CATEGORY_SEEDS.map((c) => c.slug));
    const missing = [...new Set(seeds.map((s) => s.categorySlug))].filter(
      (slug) => !known.has(slug),
    );
    if (missing.length) {
      console.warn('Missing from category-seeds.js:', missing);
    }

    const output = `const PRODUCT_SEEDS = ${JSON.stringify(seeds, null, 2)};\n\nmodule.exports = PRODUCT_SEEDS;\n`;
    fs.writeFileSync(path.resolve(__dirname, 'product-seeds.js'), output);

    console.log(
      `Wrote ${seeds.length} products (${duplicates} duplicates skipped)`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
