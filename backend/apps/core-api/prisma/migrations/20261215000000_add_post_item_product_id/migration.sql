-- AlterTable
ALTER TABLE "post_items" ADD COLUMN "product_id" UUID;

-- CreateIndex
CREATE INDEX "post_items_product_id_idx" ON "post_items"("product_id");

-- AddForeignKey
ALTER TABLE "post_items" ADD CONSTRAINT "post_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;
