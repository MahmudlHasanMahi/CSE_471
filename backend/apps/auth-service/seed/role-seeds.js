const ROLE_SEEDS = [
  {
    name: 'admin',
    permissions: {
      users: { manage: true },
      roles: { manage: true },
      reports: { resolve: true },
      content: { moderate: true },
      shops: { manage: true },
    },
  },
  {
    name: 'seller',
    permissions: {
      shops: { manage_own: true },
      stock: { manage_own: true },
      prices: { manage_own: true },
      reports: { create: true },
    },
  },
  {
    name: 'customer',
    permissions: {
      shops: { view: true },
      prices: { view: true },
      purchases: { create: true },
      reports: { create: true },
    },
  },
];

module.exports = ROLE_SEEDS;
