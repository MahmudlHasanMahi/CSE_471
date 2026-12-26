-- CreateTable
CREATE TABLE "com_posts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "product_id" UUID,
    "shop_id" UUID,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "downvotes" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "com_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "comments" (
    "id" UUID NOT NULL,
    "com_post_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "parent_id" UUID,
    "content" TEXT NOT NULL,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "downvotes" INTEGER NOT NULL DEFAULT 0,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "com_posts_user_id_idx" ON "com_posts"("user_id");

-- CreateIndex
CREATE INDEX "com_posts_product_id_idx" ON "com_posts"("product_id");

-- CreateIndex
CREATE INDEX "com_posts_shop_id_idx" ON "com_posts"("shop_id");

-- CreateIndex
CREATE INDEX "com_posts_created_at_idx" ON "com_posts"("created_at");

-- CreateIndex
CREATE INDEX "com_posts_tags_idx" ON "com_posts" USING GIN ("tags");

-- CreateIndex
CREATE INDEX "comments_com_post_id_created_at_idx" ON "comments"("com_post_id", "created_at");

-- CreateIndex
CREATE INDEX "comments_parent_id_idx" ON "comments"("parent_id");

-- CreateIndex
CREATE INDEX "comments_user_id_idx" ON "comments"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "comments_id_com_post_id_key" ON "comments"("id", "com_post_id");

-- AddForeignKey
ALTER TABLE "com_posts" ADD CONSTRAINT "com_posts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "com_posts" ADD CONSTRAINT "com_posts_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_com_post_id_fkey" FOREIGN KEY ("com_post_id") REFERENCES "com_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_id_com_post_id_fkey" FOREIGN KEY ("parent_id", "com_post_id") REFERENCES "comments"("id", "com_post_id") ON DELETE CASCADE ON UPDATE CASCADE;
