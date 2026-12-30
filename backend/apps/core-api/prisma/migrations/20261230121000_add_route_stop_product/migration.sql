-- Link route stops to the product that prompted the stop.
-- RouteStop.productId was added to the Prisma schema without a matching migration,
-- so any query selecting Product.routeStops failed at runtime and in Prisma Studio.
ALTER TABLE "route_stops"
  ADD COLUMN IF NOT EXISTS "product_id" UUID;

CREATE INDEX IF NOT EXISTS "route_stops_product_id_idx"
  ON "route_stops"("product_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'route_stops_product_id_fkey'
      AND conrelid = 'route_stops'::regclass
  ) THEN
    ALTER TABLE "route_stops"
      ADD CONSTRAINT "route_stops_product_id_fkey"
      FOREIGN KEY ("product_id") REFERENCES "products"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
