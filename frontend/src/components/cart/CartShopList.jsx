import { Alert, Box, ButtonBase, Typography } from "@mui/material";
import { colors } from "../../../theme";
import { useNearbyShops } from "../../api/shop.api";
import { designColors, priceLabel } from "../products/format";

const messageSx = { fontSize: 12, color: "text.secondary", p: "10px 14px" };

export default function CartShopList({ productId, lat, lng, km = 5, selectedShopId, onSelect }) {
  // The request waits until lat and lng are known
  const shops = useNearbyShops({ lat, lng, km, productId });

  if (lat == null || lng == null) return null; // nothing to show yet
  if (shops.isLoading) return <Typography sx={messageSx}>Finding shops…</Typography>;
  if (shops.isError) return <Alert severity="error">{shops.error.message}</Alert>;

  const results = shops.data ?? [];

  if (results.length === 0) {
    return <Typography sx={messageSx}>No shops within {km} km have this product.</Typography>;
  }

  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: "10px", bgcolor: "background.paper" }}>
      {results.map((shop) => (
        <ButtonBase
          key={shop.id}
          onClick={() => onSelect(shop)} // tell the page which shop was pressed
          aria-pressed={shop.id === selectedShopId}
          sx={{
            width: "100%",
            textAlign: "left",
            fontFamily: "inherit",
            bgcolor: shop.id === selectedShopId ? colors.blush : "transparent",
            display: "flex",
            alignItems: "center",
            gap: 2,
            p: "10px 14px",
            borderBottom: 1,
            borderColor: "divider",
            "&:last-child": { borderBottom: 0 },
          }}
        >
          {/* flex: 1 pushes stock and price to the right */}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{shop.name}</Typography>
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              {shop.location} · {shop.distanceKm.toFixed(2)} km away
            </Typography>
          </Box>

          <Typography
            sx={{ fontSize: 12, color: shop.inStock ? designColors.inStockText : designColors.outText }}
          >
            {shop.inStock ? "In stock" : "Out of stock"}
          </Typography>
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{priceLabel(shop)}</Typography>
        </ButtonBase>
      ))}
    </Box>
  );
}
