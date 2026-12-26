-- Keep profiles.points in sync with net votes (upvotes - downvotes)
-- across com_posts and comments on INSERT, UPDATE, and DELETE (including cascades).
CREATE OR REPLACE FUNCTION sync_profile_points_from_vote_counters()
RETURNS TRIGGER AS $$
DECLARE
  old_delta INTEGER := 0;
  new_delta INTEGER := 0;
BEGIN
  IF TG_OP = 'INSERT' THEN
    new_delta := COALESCE(NEW."upvotes", 0) - COALESCE(NEW."downvotes", 0);
    IF new_delta <> 0 THEN
      EXECUTE format(
        'UPDATE %I."profiles" SET "points" = "points" + $1 WHERE "id" = $2',
        TG_TABLE_SCHEMA
      ) USING new_delta, NEW."user_id";
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    old_delta := COALESCE(OLD."upvotes", 0) - COALESCE(OLD."downvotes", 0);
    IF old_delta <> 0 THEN
      EXECUTE format(
        'UPDATE %I."profiles" SET "points" = "points" - $1 WHERE "id" = $2',
        TG_TABLE_SCHEMA
      ) USING old_delta, OLD."user_id";
    END IF;
    RETURN OLD;

  ELSIF TG_OP = 'UPDATE' THEN
    old_delta := COALESCE(OLD."upvotes", 0) - COALESCE(OLD."downvotes", 0);
    new_delta := COALESCE(NEW."upvotes", 0) - COALESCE(NEW."downvotes", 0);

    IF OLD."user_id" IS DISTINCT FROM NEW."user_id" THEN
      IF old_delta <> 0 THEN
        EXECUTE format(
          'UPDATE %I."profiles" SET "points" = "points" - $1 WHERE "id" = $2',
          TG_TABLE_SCHEMA
        ) USING old_delta, OLD."user_id";
      END IF;
      IF new_delta <> 0 THEN
        EXECUTE format(
          'UPDATE %I."profiles" SET "points" = "points" + $1 WHERE "id" = $2',
          TG_TABLE_SCHEMA
        ) USING new_delta, NEW."user_id";
      END IF;
    ELSIF old_delta <> new_delta THEN
      EXECUTE format(
        'UPDATE %I."profiles" SET "points" = "points" + $1 WHERE "id" = $2',
        TG_TABLE_SCHEMA
      ) USING (new_delta - old_delta), NEW."user_id";
    END IF;
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_com_posts_sync_profile_points" ON "com_posts";
CREATE TRIGGER "trg_com_posts_sync_profile_points"
AFTER INSERT OR UPDATE OF "upvotes", "downvotes", "user_id" OR DELETE ON "com_posts"
FOR EACH ROW
EXECUTE FUNCTION sync_profile_points_from_vote_counters();

DROP TRIGGER IF EXISTS "trg_comments_sync_profile_points" ON "comments";
CREATE TRIGGER "trg_comments_sync_profile_points"
AFTER INSERT OR UPDATE OF "upvotes", "downvotes", "user_id" OR DELETE ON "comments"
FOR EACH ROW
EXECUTE FUNCTION sync_profile_points_from_vote_counters();
