const { PrismaClient } = require('../generated/client');

const prisma = new PrismaClient();

const defaultCategories = [
  {
    name: 'Food',
    slug: 'food',
    parentId: null,
    createdByAi: false,
  },
  {
    name: 'Other',
    slug: 'other',
    parentId: null,
    createdByAi: false,
  },
];

async function main() {
  for (const category of defaultCategories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {}, // Leave existing data untouched if already present
      create: category,
    });
  }
  console.log('Core categories seeded successfully.');
}

main()
  .catch((e) => {
    console.error('Error seeding core categories:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
