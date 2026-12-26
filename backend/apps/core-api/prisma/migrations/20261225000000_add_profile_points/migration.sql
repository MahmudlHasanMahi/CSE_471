-- AlterTable
ALTER TABLE "profiles" ADD COLUMN "points" INTEGER NOT NULL DEFAULT 0;

-- Backfill existing profile points from community posts and comments
UPDATE "profiles" p
SET "points" = COALESCE(
  (SELECT SUM(cp."upvotes" - cp."downvotes") FROM "com_posts" cp WHERE cp."user_id" = p."id"),
  0
) + COALESCE(
  (SELECT SUM(c."upvotes" - c."downvotes") FROM "comments" c WHERE c."user_id" = p."id"),
  0
);
