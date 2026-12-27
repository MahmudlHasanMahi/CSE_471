// Latest prices and availability per shop and product.
// availability: in_stock | out_of_stock | unknown
const SHOP_PRODUCT_SEEDS = [
  // Karim General Store (seller)
  {
    shopName: 'Karim General Store',
    productName: 'Egg Loose',
    price: 12,
    availability: 'in_stock',
    stockQuantity: 120,
  },
  {
    shopName: 'Karim General Store',
    productName: 'Badhakopi Cabbage',
    price: 62,
    availability: 'in_stock',
    stockQuantity: 20,
  },
  {
    shopName: 'Karim General Store',
    productName: 'Fulcopy (Cauliflower)',
    price: 78,
    availability: 'in_stock',
    stockQuantity: 15,
  },
  {
    shopName: 'Karim General Store',
    productName: 'Kacha Morich Green Chilli',
    price: 105,
    availability: 'in_stock',
    stockQuantity: 10,
  },
  {
    shopName: 'Karim General Store',
    productName: 'Tomato Red (Local)',
    price: 145,
    availability: 'in_stock',
    stockQuantity: 25,
  },
  {
    shopName: 'Karim General Store',
    productName: 'Shobuj Sheem (Bean Flat) kg',
    price: 58,
    availability: 'out_of_stock',
    stockQuantity: 0,
  },
  {
    shopName: 'Karim General Store',
    productName: 'Saad Bit Salt 100gm',
    price: 52,
    availability: 'in_stock',
    stockQuantity: 40,
  },
  {
    shopName: 'Karim General Store',
    productName: 'Seylon Family Blend Tea 500gm',
    price: 285,
    availability: 'in_stock',
    stockQuantity: 18,
    daysAgo: 6,
  },

  // Karim Mini Mart (seller)
  {
    shopName: 'Karim Mini Mart',
    productName: 'Egg Loose',
    price: 12.5,
    availability: 'in_stock',
    stockQuantity: 60,
  },
  {
    shopName: 'Karim Mini Mart',
    productName: 'Broiler Chicken (Without Skin) kg',
    price: 295,
    availability: 'in_stock',
    stockQuantity: 8,
  },
  {
    shopName: 'Karim Mini Mart',
    productName: 'Malta (Orange)',
    price: 290,
    availability: 'in_stock',
    stockQuantity: 12,
  },
  {
    shopName: 'Karim Mini Mart',
    productName: 'Schweppes Soda Water 330ml Can',
    price: 305,
    availability: 'in_stock',
    stockQuantity: 24,
  },
  {
    shopName: 'Karim Mini Mart',
    productName: 'Tomato Red (Local)',
    price: 148,
    availability: 'unknown',
    stockQuantity: null,
  },

  // Dhaka Bazaar Traders
  {
    shopName: 'Dhaka Bazaar Traders (pending)',
    productName: 'Badhakopi Cabbage',
    price: 58,
    availability: 'in_stock',
    stockQuantity: 30,
  },
  {
    shopName: 'Dhaka Bazaar Traders (pending)',
    productName: 'Fulcopy (Cauliflower)',
    price: 72,
    availability: 'in_stock',
    stockQuantity: 22,
  },
  {
    shopName: 'Dhaka Bazaar Traders (pending)',
    productName: 'Tomato Green & Red (Kacha Paka) kg',
    price: 126,
    availability: 'in_stock',
    stockQuantity: 20,
  },
  {
    shopName: 'Dhaka Bazaar Traders (pending)',
    productName: 'Shobuj Sheem (Bean Flat) kg',
    price: 52,
    availability: 'in_stock',
    stockQuantity: 14,
  },
  {
    shopName: 'Dhaka Bazaar Traders (pending)',
    productName: 'Kacha Morich Green Chilli',
    price: 98,
    availability: 'in_stock',
    stockQuantity: 9,
  },
  {
    shopName: 'Dhaka Bazaar Traders (pending)',
    productName: 'Egg Loose',
    price: 11.5,
    availability: 'in_stock',
    stockQuantity: null,
  },

  // Rangpur Daily Needs
  {
    shopName: 'Rangpur Daily Needs (pending)',
    productName: 'Egg Loose',
    price: 11.8,
    availability: 'in_stock',
    stockQuantity: 90,
  },
  {
    shopName: 'Rangpur Daily Needs (pending)',
    productName: 'Broiler Chicken (Without Skin) kg',
    price: 290,
    availability: 'in_stock',
    stockQuantity: 6,
  },
  {
    shopName: 'Rangpur Daily Needs (pending)',
    productName: 'Saad Bit Salt 100gm',
    price: 48,
    availability: 'in_stock',
    stockQuantity: 50,
  },
  {
    shopName: 'Rangpur Daily Needs (pending)',
    productName: 'Seylon Family Blend Tea 500gm',
    price: 280,
    availability: 'in_stock',
    stockQuantity: 20,
  },
  {
    shopName: 'Rangpur Daily Needs (pending)',
    productName: 'Tomato Red (Local)',
    price: 142,
    availability: 'in_stock',
    stockQuantity: null,
  },

  // Narayanganj Wholesale Depot
  {
    shopName: 'Narayanganj Wholesale Depot (pending)',
    productName: 'Badhakopi Cabbage',
    price: 55,
    availability: 'in_stock',
    stockQuantity: 50,
  },
  {
    shopName: 'Narayanganj Wholesale Depot (pending)',
    productName: 'Egg Loose',
    price: 11,
    availability: 'in_stock',
    stockQuantity: 300,
  },
  {
    shopName: 'Narayanganj Wholesale Depot (pending)',
    productName: 'Tomato Red (Local)',
    price: 135,
    availability: 'in_stock',
    stockQuantity: 80,
  },
  {
    shopName: 'Narayanganj Wholesale Depot (pending)',
    productName: 'Shobuj Sheem (Bean Flat) kg',
    price: 49,
    availability: 'in_stock',
    stockQuantity: 35,
  },

  // Bogura Online Grocery (scraper)
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Ferrero Rocher Chocolate 200gm',
    price: 1295,
    availability: 'in_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Lady Anna Chicken Soup 66g',
    price: 215,
    availability: 'in_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Richesse Corned Beef Loaf 340gm Brazil',
    price: 445,
    availability: 'in_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Roast Chicken',
    price: 195,
    availability: 'in_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Schweppes Tonic Water 330ml Can',
    price: 298,
    availability: 'in_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Spanisha Healthy & Active Olive Oil 100ml',
    price: 325,
    availability: 'in_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Tayas Orient Strawberry 250gm',
    price: 1040,
    availability: 'in_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Beijing Hash (Duck) Dressed 2-3 kg',
    price: 575,
    availability: 'out_of_stock',
  },
  {
    shopName: 'Bogura Online Grocery (pending)',
    productName: 'Malta (Orange)',
    price: 280,
    availability: 'unknown',
  },
];

module.exports = SHOP_PRODUCT_SEEDS;
