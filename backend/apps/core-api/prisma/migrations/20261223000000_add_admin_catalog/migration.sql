ALTER TABLE "shops"
    ADD COLUMN "contact_phone" TEXT,
    ADD COLUMN "contact_email" TEXT,
    ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "products"
    ADD COLUMN "variant" TEXT,
    ADD COLUMN "barcode" TEXT,
    ADD COLUMN "package_quantity" DECIMAL(10,3),
    ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX "products_barcode_key" ON "products"("barcode");

CREATE TABLE "shop_products" (
    "id" UUID NOT NULL,
    "shop_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_products_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "shop_products_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "shop_products_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "shop_products_shop_id_product_id_key" ON "shop_products"("shop_id", "product_id");
CREATE INDEX "shop_products_product_id_idx" ON "shop_products"("product_id");

-- Duplicate candidates include legacy catalog entries and use non-unique indexes
-- so an administrator can explicitly confirm a legitimate match.
CREATE FUNCTION catalog_match_key(TEXT) RETURNS TEXT
    LANGUAGE SQL IMMUTABLE PARALLEL SAFE
    RETURN lower(btrim(regexp_replace(normalize(coalesce($1, ''), NFKC), '[[:space:]]+', ' ', 'g')));

CREATE INDEX "shops_catalog_match_idx" ON "shops" (catalog_match_key("name"), catalog_match_key("location"));
CREATE INDEX "products_catalog_match_idx" ON "products" (catalog_match_key("name"), catalog_match_key("brand"));
