-- Restore the active catalog and availability fields on top of the shared
-- shop_products table introduced by the product-page integration.
ALTER TABLE "shops"
    ADD COLUMN IF NOT EXISTS "contact_phone" TEXT,
    ADD COLUMN IF NOT EXISTS "contact_email" TEXT,
    ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "products"
    ADD COLUMN IF NOT EXISTS "variant" TEXT,
    ADD COLUMN IF NOT EXISTS "barcode" TEXT,
    ADD COLUMN IF NOT EXISTS "package_quantity" DECIMAL(10,3),
    ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS "products_barcode_key" ON "products"("barcode");

ALTER TABLE "shop_products"
    ADD COLUMN IF NOT EXISTS "in_stock" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "stock_qty" DECIMAL(10,3),
    ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'availability_status') THEN
        CREATE TYPE "availability_status" AS ENUM ('in_stock', 'low_in_stock', 'out_of_stock');
    END IF;
END $$;

ALTER TABLE "shop_products"
    ADD COLUMN IF NOT EXISTS "availability_status" "availability_status",
    ADD COLUMN IF NOT EXISTS "last_updated_at" TIMESTAMP(3),
    ADD COLUMN IF NOT EXISTS "stock_quantity" INTEGER,
    ADD COLUMN IF NOT EXISTS "updated_by_id" UUID;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_stock_quantity_check') THEN
        ALTER TABLE "shop_products"
            ADD CONSTRAINT "shop_products_stock_quantity_check" CHECK ("stock_quantity" >= 0);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'shop_products_updated_by_id_fkey') THEN
        ALTER TABLE "shop_products"
            ADD CONSTRAINT "shop_products_updated_by_id_fkey" FOREIGN KEY ("updated_by_id")
            REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;

CREATE OR REPLACE FUNCTION catalog_match_key(TEXT) RETURNS TEXT
    LANGUAGE SQL IMMUTABLE PARALLEL SAFE
    RETURN lower(btrim(regexp_replace(normalize(coalesce($1, ''), NFKC), '[[:space:]]+', ' ', 'g')));

CREATE INDEX IF NOT EXISTS "shops_catalog_match_idx"
    ON "shops" (catalog_match_key("name"), catalog_match_key("location"));
CREATE INDEX IF NOT EXISTS "products_catalog_match_idx"
    ON "products" (catalog_match_key("name"), catalog_match_key("brand"));
CREATE INDEX IF NOT EXISTS "shop_products_updated_by_id_idx" ON "shop_products"("updated_by_id");
