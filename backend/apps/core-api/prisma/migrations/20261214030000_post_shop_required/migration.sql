-- DropForeignKey
ALTER TABLE "posts" DROP CONSTRAINT "posts_shop_id_fkey";

-- AlterTable
ALTER TABLE "posts" DROP COLUMN "shop";

-- AlterTable
ALTER TABLE "posts" ALTER COLUMN "shop_id" SET NOT NULL;

-- AddForeignKey
ALTER TABLE "posts" ADD CONSTRAINT "posts_shop_id_fkey" FOREIGN KEY ("shop_id") REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
