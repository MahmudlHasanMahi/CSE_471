-- AlterTable
ALTER TABLE "posts" ADD COLUMN "shop_id" UUID;

-- CreateIndex
CREATE INDEX "posts_shop_id_idx" ON "posts"("shop_id");

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE SET NULL ON UPDATE CASCADE;
