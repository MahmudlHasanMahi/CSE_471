BEGIN;

CREATE TABLE "shopping_routes" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "start_latitude" DECIMAL(9,6) NOT NULL CHECK ("start_latitude" BETWEEN -90 AND 90),
    "start_longitude" DECIMAL(9,6) NOT NULL CHECK ("start_longitude" BETWEEN -180 AND 180),
    "start_address" TEXT,
    "travel_mode" TEXT NOT NULL CHECK ("travel_mode" IN ('driving', 'walking', 'bicycling')),
    "total_distance_m" DOUBLE PRECISION NOT NULL CHECK ("total_distance_m" >= 0),
    "total_duration_s" DOUBLE PRECISION NOT NULL CHECK ("total_duration_s" >= 0),
    "geometry" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shopping_routes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "shopping_routes_user_id_fkey" FOREIGN KEY ("user_id")
        REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "route_stops" (
    "id" UUID NOT NULL,
    "route_id" UUID NOT NULL,
    "shop_id" UUID NOT NULL,
    "stop_order" INTEGER NOT NULL CHECK ("stop_order" > 0),
    "distance_from_prev_m" DOUBLE PRECISION NOT NULL CHECK ("distance_from_prev_m" >= 0),
    "duration_from_prev_s" DOUBLE PRECISION NOT NULL CHECK ("duration_from_prev_s" >= 0),

    CONSTRAINT "route_stops_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "route_stops_route_id_fkey" FOREIGN KEY ("route_id")
        REFERENCES "shopping_routes"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "route_stops_shop_id_fkey" FOREIGN KEY ("shop_id")
        REFERENCES "shops"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "shopping_routes_user_id_created_at_idx" ON "shopping_routes"("user_id", "created_at");
CREATE UNIQUE INDEX "route_stops_route_id_stop_order_key" ON "route_stops"("route_id", "stop_order");
CREATE UNIQUE INDEX "route_stops_route_id_shop_id_key" ON "route_stops"("route_id", "shop_id");
CREATE INDEX "route_stops_shop_id_idx" ON "route_stops"("shop_id");

COMMIT;
