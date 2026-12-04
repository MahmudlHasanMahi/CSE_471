require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const { PrismaClient } = require('../generated/client');
const ROLE_SEEDS = require('./role-seeds');

async function main() {
  const prisma = new PrismaClient();
  try {
    await Promise.all(
      ROLE_SEEDS.map((role) =>
        prisma.role.upsert({
          where: { name: role.name },
          update: {},
          create: { name: role.name, permissions: role.permissions },
        }),
      ),
    );
    console.log(`Seeded ${ROLE_SEEDS.length} roles`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
