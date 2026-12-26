BEGIN;

CREATE TYPE "availability_status" AS ENUM ('in_stock', 'low_in_stock', 'out_of_stock');

ALTER TABLE "shop_products"
    ADD COLUMN "availability_status" "availability_status",
    ADD COLUMN "last_updated_at" TIMESTAMP(3),
    ADD COLUMN "stock_quantity" INTEGER,
    ADD COLUMN "updated_by_id" UUID,
    ADD CONSTRAINT "shop_products_stock_quantity_check" CHECK ("stock_quantity" >= 0),
    ADD CONSTRAINT "shop_products_updated_by_id_fkey" FOREIGN KEY ("updated_by_id")
        REFERENCES "profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "shop_products_updated_by_id_idx" ON "shop_products"("updated_by_id");

COMMIT;
