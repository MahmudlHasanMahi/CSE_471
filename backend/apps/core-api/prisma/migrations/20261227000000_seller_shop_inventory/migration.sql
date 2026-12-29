-- Restore shop details used by seller store registration and store cards.
ALTER TABLE "shops"
  ADD COLUMN IF NOT EXISTS "category" TEXT,
  ADD COLUMN IF NOT EXISTS "phone" TEXT;

-- Seller-managed listing price; falls back to products.source_price when unset.
ALTER TABLE "shop_products"
  ADD COLUMN IF NOT EXISTS "price" DECIMAL(10,2);
