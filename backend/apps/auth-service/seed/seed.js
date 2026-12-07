require('dotenv').config({
  path: require('path').resolve(__dirname, '../../../../.env'),
});

const bcrypt = require('bcryptjs');
const { PrismaClient } = require('../generated/client');
const {
  PrismaClient: CorePrismaClient,
} = require('../../core-api/generated/client');
const ROLE_SEEDS = require('./role-seeds');
const TEST_USER_SEEDS = require('./test-user-seeds');

const BCRYPT_ROUNDS = 12;
const TEST_PASSWORD = process.env.SEED_TEST_PASSWORD;

async function seedRoles(prisma) {
  const roles = await Promise.all(
    ROLE_SEEDS.map((role) =>
      prisma.role.upsert({
        where: { name: role.name },
        update: {},
        create: { name: role.name, permissions: role.permissions },
      }),
    ),
  );

  return new Map(roles.map((role) => [role.name, role]));
}

async function seedTestUsers(prisma, corePrisma, roleByName) {
  for (const seed of TEST_USER_SEEDS) {
    const role = roleByName.get(seed.role);
    if (!role) {
      throw new Error(`Role "${seed.role}" is not configured`);
    }

    const passwordHash = await bcrypt.hash(TEST_PASSWORD, BCRYPT_ROUNDS);
    const user = await prisma.user.upsert({
      where: { email: seed.email },
      update: {
        roleId: role.id,
        status: 'active',
        emailVerifiedAt: new Date(),
        passwordCredential: {
          upsert: {
            create: { passwordHash },
            update: { passwordHash },
          },
        },
      },
      create: {
        email: seed.email,
        roleId: role.id,
        status: 'active',
        emailVerifiedAt: new Date(),
        passwordCredential: { create: { passwordHash } },
      },
    });

    await corePrisma.profile.upsert({
      where: { id: user.id },
      update: { name: seed.name },
      create: { id: user.id, name: seed.name },
    });
  }

  return TEST_USER_SEEDS.length;
}

async function main() {
  const prisma = new PrismaClient();
  const corePrisma = new CorePrismaClient();

  try {
    const roleByName = await seedRoles(prisma);
    console.log(`Seeded ${ROLE_SEEDS.length} roles`);

    const userCount = await seedTestUsers(prisma, corePrisma, roleByName);
    console.log(`Seeded ${userCount} test users`);
  } finally {
    await Promise.all([prisma.$disconnect(), corePrisma.$disconnect()]);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
