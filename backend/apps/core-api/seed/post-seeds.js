const { createHash } = require('node:crypto');

const DAY_MS = 24 * 60 * 60 * 1000;

// Deterministic ids make re-seeding safe: only these seeded rows are replaced.
function stableUuid(key) {
  const hex = createHash('sha256').update(key).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const NOTES = [
  'Weekly grocery run',
  'Local market purchase',
  'Monthly restock',
  'Picked up on the way home',
  'Family shopping trip',
  'Quick top-up from the corner shop',
];

// Prices are generated around each product's catalog price and spread across
// the last year, so every product has history for 30D, 90D, 6M and 1Y charts.
const PRODUCT_CONFIGS = [
  {
    name: 'Egg Loose',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'pcs',
    quantities: [6, 12, 30],
    volatility: 0.05,
    trend: 0.08,
    phase: 0.2,
  },
  {
    name: 'Badhakopi Cabbage',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'pcs',
    quantities: [1, 2, 3],
    volatility: 0.12,
    trend: -0.06,
    phase: 1.1,
  },
  {
    name: 'Fulcopy (Cauliflower)',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'pcs',
    quantities: [1, 2, 4],
    volatility: 0.14,
    trend: 0.05,
    phase: 2.0,
  },
  {
    name: 'Kacha Morich Green Chilli',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'kg',
    quantities: [1, 1, 2],
    volatility: 0.2,
    trend: 0.16,
    phase: 2.8,
  },
  {
    name: 'Tomato Red (Local)',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'kg',
    quantities: [1, 1, 2, 3],
    volatility: 0.18,
    trend: 0.1,
    phase: 0.8,
  },
  {
    name: 'Tomato Green & Red (Kacha Paka) kg',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'kg',
    quantities: [1, 2],
    volatility: 0.16,
    trend: 0.07,
    phase: 1.7,
  },
  {
    name: 'Shobuj Sheem (Bean Flat) kg',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'kg',
    quantities: [1, 1, 2],
    volatility: 0.13,
    trend: -0.08,
    phase: 2.4,
  },
  {
    name: 'Broiler Chicken (Without Skin) kg',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'kg',
    quantities: [1, 1, 2],
    volatility: 0.08,
    trend: 0.12,
    phase: 3.1,
  },
  {
    name: 'Malta (Orange)',
    category: 'Food',
    sizeValue: 1,
    sizeUnit: 'kg',
    quantities: [1, 2],
    volatility: 0.1,
    trend: -0.05,
    phase: 0.4,
  },
  {
    name: 'Saad Bit Salt 100gm',
    category: 'Food',
    sizeValue: 100,
    sizeUnit: 'g',
    quantities: [1, 2, 3],
    volatility: 0.04,
    trend: 0.03,
    phase: 1.4,
  },
  {
    name: 'Seylon Family Blend Tea 500gm',
    category: 'Food',
    sizeValue: 500,
    sizeUnit: 'g',
    quantities: [1, 1, 2],
    volatility: 0.05,
    trend: 0.06,
    phase: 2.2,
  },
  {
    name: 'Lady Anna Chicken Soup 66g',
    category: 'Food',
    sizeValue: 66,
    sizeUnit: 'g',
    quantities: [1, 2],
    volatility: 0.05,
    trend: 0.02,
    phase: 2.9,
  },
  {
    name: 'Ferrero Rocher Chocolate 200gm',
    category: 'Food',
    sizeValue: 200,
    sizeUnit: 'g',
    quantities: [1, 1],
    volatility: 0.06,
    trend: 0.04,
    phase: 0.6,
  },
  {
    name: 'Richesse Corned Beef Loaf 340gm Brazil',
    category: 'Food',
    sizeValue: 340,
    sizeUnit: 'g',
    quantities: [1, 1, 2],
    volatility: 0.07,
    trend: 0.07,
    phase: 1.9,
  },
  {
    name: 'Spanisha Healthy & Active Olive Oil 100ml',
    category: 'Food',
    sizeValue: 100,
    sizeUnit: 'ml',
    quantities: [1, 2],
    volatility: 0.06,
    trend: 0.09,
    phase: 2.6,
  },
  {
    name: 'Tayas Orient Strawberry 250gm',
    category: 'Food',
    sizeValue: 250,
    sizeUnit: 'g',
    quantities: [1, 1],
    volatility: 0.05,
    trend: 0.04,
    phase: 3.3,
  },
];

const roundHalf = (value) => Math.round(value * 2) / 2;
const roundTwo = (value) => Math.round(value * 100) / 100;

function buildPurchasePosts({ products, shops, profiles, today }) {
  const productByName = new Map(
    products.map((product) => [product.name, product]),
  );
  const postRows = [];
  const itemRows = [];
  let productIndex = 0;

  for (const config of PRODUCT_CONFIGS) {
    const product = productByName.get(config.name);
    if (!product) {
      productIndex += 1;
      continue;
    }

    const basePrice = Math.max(1, Number(product.sourcePrice) || 100);
    const postCount = 36 + (productIndex % 4) * 4; // 36–48 posts per product
    const category = product.category?.name ?? config.category;

    for (let i = 0; i < postCount; i += 1) {
      const progress = postCount === 1 ? 1 : i / (postCount - 1);
      const daysAgo = Math.min(
        365,
        Math.max(0, Math.round(progress * 356) + ((i * 7) % 3 === 0 ? 1 : -1)),
      );
      const date = new Date(today.getTime() - daysAgo * DAY_MS);
      const t = (356 - daysAgo) / 356; // 0 oldest -> 1 most recent
      const shop = shops[(productIndex + i) % shops.length];
      const profile = profiles[(productIndex + i) % profiles.length];
      const shopFactor = 1 + (((productIndex + i) % 5) - 2) * 0.015;

      const cycle = Math.sin(t * Math.PI * 2 + config.phase);
      const ripple =
        Math.sin(t * Math.PI * 5 + config.phase * 2 + i * 0.9) * 0.35;
      const price = Math.max(
        1,
        roundHalf(
          basePrice *
            (1 + (t - 0.5) * config.trend) *
            (1 + (cycle + ripple) * config.volatility) *
            shopFactor,
        ),
      );
      const quantity =
        config.quantities[(productIndex + i) % config.quantities.length];
      const total = roundTwo(price * quantity);

      const postId = stableUuid(`seed-post:${config.name}:${i}`);
      const itemId = stableUuid(`seed-post-item:${config.name}:${i}:0`);
      const note = NOTES[(productIndex + i) % NOTES.length];

      postRows.push({
        id: postId,
        userId: profile.id,
        shopId: shop.id,
        date,
        notes: note,
        location: shop.location,
        total,
      });

      itemRows.push({
        id: itemId,
        postId,
        productId: product.id,
        name: product.name,
        category,
        sizeValue: config.sizeValue,
        sizeUnit: config.sizeUnit,
        qty: quantity,
        price,
        total,
      });

      // Occasionally add a second item so seeded posts look like real baskets.
      if (i % 4 === 1) {
        const secondConfig =
          PRODUCT_CONFIGS[(productIndex + 3) % PRODUCT_CONFIGS.length];
        const second = productByName.get(secondConfig.name);
        if (second && second.id !== product.id) {
          const secondBase = Math.max(1, Number(second.sourcePrice) || 100);
          const secondPrice = Math.max(
            1,
            roundHalf(
              secondBase *
                (1 + Math.sin(t * Math.PI * 3 + secondConfig.phase) *
                  secondConfig.volatility),
            ),
          );
          const secondQty =
            secondConfig.quantities[i % secondConfig.quantities.length];
          const secondTotal = roundTwo(secondPrice * secondQty);
          postRows[postRows.length - 1].total = roundTwo(total + secondTotal);
          itemRows.push({
            id: stableUuid(`seed-post-item:${config.name}:${i}:1`),
            postId,
            productId: second.id,
            name: second.name,
            category: second.category?.name ?? secondConfig.category,
            sizeValue: secondConfig.sizeValue,
            sizeUnit: secondConfig.sizeUnit,
            qty: secondQty,
            price: secondPrice,
            total: secondTotal,
          });
        }
      }
    }

    productIndex += 1;
  }

  return { postRows, itemRows };
}

async function seedPurchasePosts(prisma) {
  const names = PRODUCT_CONFIGS.map((config) => config.name);
  const [products, shops, profiles] = await Promise.all([
    prisma.product.findMany({
      where: { name: { in: names }, isActive: true },
      select: {
        id: true,
        name: true,
        sourcePrice: true,
        category: { select: { name: true } },
      },
    }),
    prisma.shop.findMany({
      where: { status: 'active', isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, location: true },
    }),
    prisma.profile.findMany({
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    }),
  ]);

  if (!products.length) {
    return { posts: 0, items: 0, skipped: 'no products' };
  }
  if (!shops.length) {
    return { posts: 0, items: 0, skipped: 'no active shops' };
  }
  if (!profiles.length) {
    return { posts: 0, items: 0, skipped: 'no profiles' };
  }

  const now = new Date();
  const today = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const { postRows, itemRows } = buildPurchasePosts({
    products,
    shops,
    profiles,
    today,
  });

  const postIds = postRows.map((post) => post.id);
  const chunkSize = 500;
  const postChunks = [];
  const itemChunks = [];
  const idChunks = [];

  for (let i = 0; i < postRows.length; i += chunkSize) {
    postChunks.push(postRows.slice(i, i + chunkSize));
  }
  for (let i = 0; i < itemRows.length; i += chunkSize) {
    itemChunks.push(itemRows.slice(i, i + chunkSize));
  }
  for (let i = 0; i < postIds.length; i += chunkSize) {
    idChunks.push(postIds.slice(i, i + chunkSize));
  }

  await prisma.$transaction([
    ...idChunks.map((ids) =>
      prisma.post.deleteMany({ where: { id: { in: ids } } }),
    ),
    ...postChunks.map((data) => prisma.post.createMany({ data })),
    ...itemChunks.map((data) => prisma.postItem.createMany({ data })),
  ]);

  return { posts: postRows.length, items: itemRows.length };
}

module.exports = { seedPurchasePosts, PRODUCT_CONFIGS };
