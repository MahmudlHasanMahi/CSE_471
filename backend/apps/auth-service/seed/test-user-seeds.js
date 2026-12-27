const TEST_USER_SEEDS = [
  {
    email: 'seller@gmail.com',
    name: 'Test Seller',
    role: 'seller',
    shops: [
      {
        name: 'Karim General Store',
        phone: '01711000000',
        category: 'Grocery',
        address: 'House 14, Road 5, Mirpur 10, Dhaka',
        location: 'Mirpur 10, Dhaka',
        status: 'active',
        isVerified: true,
      },
      {
        name: 'Karim Mini Mart',
        phone: '01711000001',
        category: 'Grocery',
        address: 'Sector 7, Uttara, Dhaka',
        location: 'Uttara, Dhaka',
        status: 'pending',
        isVerified: false,
      },
    ],
  },
  {
    email: 'community@gmail.com',
    name: 'Test Community Member',
    role: 'member',
  },
  {
    email: 'admin@gmail.com',
    name: 'Test Admin',
    role: 'admin',
  },
];

module.exports = TEST_USER_SEEDS;
