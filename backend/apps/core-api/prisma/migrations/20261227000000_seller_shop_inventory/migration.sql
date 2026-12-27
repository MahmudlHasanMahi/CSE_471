-- Restore shop details used by seller store registration and store cards.
ALTER TABLE "shops"
  ADD COLUMN "category" TEXT,
  ADD COLUMN "phone" TEXT;

-- Seller-managed listing price; falls back to products.source_price when unset.
ALTER TABLE "shop_products"
  ADD COLUMN "price" DECIMAL(10,2);
