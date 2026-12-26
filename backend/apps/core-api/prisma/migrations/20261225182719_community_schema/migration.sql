/*
  Warnings:

  - You are about to drop the column `product_id` on the `com_posts` table. All the data in the column will be lost.
  - You are about to drop the column `shop_id` on the `com_posts` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "VoteType" AS ENUM ('UP', 'DOWN');

-- DropForeignKey
ALTER TABLE "com_posts" DROP CONSTRAINT "com_posts_product_id_fkey";

-- DropForeignKey
ALTER TABLE "shops" DROP CONSTRAINT "shops_owner_id_fkey";

-- DropIndex
DROP INDEX "com_posts_product_id_idx";

-- DropIndex
DROP INDEX "com_posts_shop_id_idx";

-- AlterTable
ALTER TABLE "com_posts" DROP COLUMN "product_id",
DROP COLUMN "shop_id";

-- CreateTable
CREATE TABLE "com_post_votes" (
    "user_id" UUID NOT NULL,
    "com_post_id" UUID NOT NULL,
    "type" "VoteType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "com_post_votes_pkey" PRIMARY KEY ("user_id","com_post_id")
);

-- CreateTable
CREATE TABLE "comment_votes" (
    "user_id" UUID NOT NULL,
    "comment_id" UUID NOT NULL,
    "type" "VoteType" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comment_votes_pkey" PRIMARY KEY ("user_id","comment_id")
);

-- CreateTable
CREATE TABLE "_ComPostToProduct" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_ComPostToProduct_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_ComPostToShop" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_ComPostToShop_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_CommentToProduct" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_CommentToProduct_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateTable
CREATE TABLE "_CommentToShop" (
    "A" UUID NOT NULL,
    "B" UUID NOT NULL,

    CONSTRAINT "_CommentToShop_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "com_post_votes_com_post_id_idx" ON "com_post_votes"("com_post_id");

-- CreateIndex
CREATE INDEX "comment_votes_comment_id_idx" ON "comment_votes"("comment_id");

-- CreateIndex
CREATE INDEX "_ComPostToProduct_B_index" ON "_ComPostToProduct"("B");

-- CreateIndex
CREATE INDEX "_ComPostToShop_B_index" ON "_ComPostToShop"("B");

-- CreateIndex
CREATE INDEX "_CommentToProduct_B_index" ON "_CommentToProduct"("B");

-- CreateIndex
CREATE INDEX "_CommentToShop_B_index" ON "_CommentToShop"("B");

-- AddForeignKey
ALTER TABLE "com_post_votes" ADD CONSTRAINT "com_post_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "com_post_votes" ADD CONSTRAINT "com_post_votes_com_post_id_fkey" FOREIGN KEY ("com_post_id") REFERENCES "com_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_votes" ADD CONSTRAINT "comment_votes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comment_votes" ADD CONSTRAINT "comment_votes_comment_id_fkey" FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComPostToProduct" ADD CONSTRAINT "_ComPostToProduct_A_fkey" FOREIGN KEY ("A") REFERENCES "com_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComPostToProduct" ADD CONSTRAINT "_ComPostToProduct_B_fkey" FOREIGN KEY ("B") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComPostToShop" ADD CONSTRAINT "_ComPostToShop_A_fkey" FOREIGN KEY ("A") REFERENCES "com_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ComPostToShop" ADD CONSTRAINT "_ComPostToShop_B_fkey" FOREIGN KEY ("B") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CommentToProduct" ADD CONSTRAINT "_CommentToProduct_A_fkey" FOREIGN KEY ("A") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CommentToProduct" ADD CONSTRAINT "_CommentToProduct_B_fkey" FOREIGN KEY ("B") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CommentToShop" ADD CONSTRAINT "_CommentToShop_A_fkey" FOREIGN KEY ("A") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_CommentToShop" ADD CONSTRAINT "_CommentToShop_B_fkey" FOREIGN KEY ("B") REFERENCES "shops"("id") ON DELETE CASCADE ON UPDATE CASCADE;
