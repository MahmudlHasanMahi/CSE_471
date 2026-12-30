import { useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Alert, Box, Button, Link, Skeleton, TextField, Typography } from "@mui/material";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { colors } from "../../../theme";
import { useProduct, useProductShops } from "../../api/product.api";
import { useNearbyShops } from "../../api/shop.api";
import { designColors, formatPrice, priceLabel } from "./format";
import AddToCart from "./AddToCart";
import AddToWatch from "./AddToWatch";

const cardSx = {
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  p: "20px",
};
const muted = { fontSize: 12, color: "text.secondary" };

const inRange = (value, min, max) =>
  value.trim() !== "" && Number(value) >= min && Number(value) <= max;

function ShopRow({ shop }) {
  const { name, location, distanceKm, inStock, stockQty } = shop;
  const stock = !inStock ? "Out of stock" : stockQty != null ? `${stockQty} in stock` : "In stock";

  return (
    <Box component="article" sx={{ ...cardSx, display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 2 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography component="h3" sx={{ fontSize: 16, fontWeight: 600 }}>{name}</Typography>
        <Typography sx={muted}>{location} · {distanceKm.toFixed(2)} km away</Typography>
      </Box>
      <Box sx={{ textAlign: "right", ml: "auto" }}>
        <Typography sx={{ fontSize: 20, fontWeight: 600 }}>{priceLabel(shop)}</Typography>
        <Box
          component="span"
          sx={{
            display: "inline-block",
            px: "12px",
            py: "4px",
            borderRadius: "20px",
            fontSize: 12,
            fontWeight: 500,
            bgcolor: inStock ? designColors.inStockBg : designColors.outBg,
            color: inStock ? designColors.inStockText : designColors.outText,
          }}
        >
          {stock}
        </Box>
      </Box>
    </Box>
  );
}

function ProductShopCard({ shop }) {
  const { name, location, address, isVerified, price, inStock, stockQty } = shop;
  const stock = !inStock ? "Out of stock" : stockQty != null ? `${stockQty} in stock` : "In stock";

  return (
    <Box
      component="article"
      sx={{
        ...cardSx,
        p: "14px 18px",
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
          <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere" }}>
            {name}
          </Typography>
          {isVerified && (
            <VerifiedOutlinedIcon titleAccess="Verified shop" sx={{ fontSize: 16, color: designColors.inStockText }} />
          )}
        </Box>
        <Typography sx={{ ...muted, mt: "3px", display: "flex", alignItems: "flex-start", gap: "4px" }}>
          <LocationOnOutlinedIcon sx={{ fontSize: 14, mt: "1px", flexShrink: 0 }} />
          <span>{[location, address].filter(Boolean).join(" · ")}</span>
        </Typography>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px", ml: "auto" }}>
        <Typography sx={{ fontSize: 18, fontWeight: 600 }}>{formatPrice(price)}</Typography>
        <Box
          component="span"
          sx={{
            display: "inline-block",
            px: "10px",
            py: "3px",
            borderRadius: "20px",
            fontSize: 12,
            fontWeight: 500,
            bgcolor: inStock ? designColors.inStockBg : designColors.outBg,
            color: inStock ? designColors.inStockText : designColors.outText,
          }}
        >
          {stock}
        </Box>
      </Box>
    </Box>
  );
}

function ProductShopList({ productId }) {
  const shops = useProductShops(productId);
  const results = shops.data ?? [];
  const available = results.filter((shop) => shop.inStock).length;

  return (
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: "14px", mt: "32px" }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "10px" }}>
        <Typography component="h2" sx={{ fontSize: 22, fontWeight: 600 }}>
          Available at these shops
        </Typography>
        {shops.isSuccess && (
          <Typography sx={muted}>
            {results.length
              ? `${available} of ${results.length} ${results.length === 1 ? "shop" : "shops"} in stock`
              : "No listings yet"}
          </Typography>
        )}
      </Box>

      {shops.isError && (
        <Alert severity="error" action={<Button onClick={() => shops.refetch()}>Retry</Button>}>
          {shops.error.message}
        </Alert>
      )}
      {shops.isLoading && <Skeleton variant="rounded" height={112} />}
      {shops.isSuccess && results.length === 0 && (
        <Box sx={{ ...cardSx, display: "flex", alignItems: "center", gap: "10px", color: "text.secondary" }}>
          <StorefrontOutlinedIcon />
          <Typography sx={{ fontSize: 14 }}>No shops have listed this product yet.</Typography>
        </Box>
      )}
      {shops.isSuccess && results.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          {results.map((shop) => (
            <ProductShopCard key={shop.id} shop={shop} />
          ))}
        </Box>
      )}
    </Box>
  );
}

function ShopFinder({ productId }) {
  const [form, setForm] = useState({ lat: "", lng: "", km: "1" });
  const [search, setSearch] = useState(null); // set by "Check Shops"
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");
  const shops = useNearbyShops({ ...search, productId }, { enabled: Boolean(search) });

  const valid =
    inRange(form.lat, -90, 90) && inRange(form.lng, -180, 180) && Number(form.km) > 0 && Number(form.km) <= 100;

  const useMyLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Your browser can't share a location. Enter it by hand.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setForm((current) => ({
          ...current,
          lat: coords.latitude.toFixed(6),
          lng: coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      () => {
        setLocationError("Couldn't get your location. Allow access or enter it by hand.");
        setLocating(false);
      },
      { timeout: 10000 },
    );
  };

  const submit = (event) => {
    event.preventDefault();
    if (!valid) return;
    const next = { lat: Number(form.lat), lng: Number(form.lng), km: Number(form.km) };
    // same values as last time: fetch again
    if (search && Object.keys(next).every((key) => next[key] === search[key])) shops.refetch();
    else setSearch(next);
  };

  const field = (name, label) => (
    <TextField
      label={label}
      type="number"
      value={form[name]}
      onChange={(e) => setForm({ ...form, [name]: e.target.value })}
      slotProps={{ htmlInput: { step: "any" } }}
      sx={{ flex: "1 1 160px" }}
    />
  );

  const results = shops.data ?? [];
  const available = results.filter((shop) => shop.inStock).length;

  return (
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: "16px", mt: "32px" }}>
      <Typography component="h2" sx={{ fontSize: 22, fontWeight: 600 }}>Find it nearby</Typography>

      <Box component="form" noValidate onSubmit={submit} sx={{ ...cardSx, display: "flex", flexDirection: "column", gap: "16px" }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
          {field("lat", "Latitude")}
          {field("lng", "Longitude")}
          <Button variant="outlined" startIcon={<MyLocationIcon />} onClick={useMyLocation} disabled={locating} sx={{ height: 52 }}>
            {locating ? "Locating…" : "Use my location"}
          </Button>
        </Box>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
          {field("km", "Distance (km, up to 100)")}
          <Button type="submit" variant="contained" disabled={!valid} sx={{ height: 52, px: 4 }}>
            Check Shops
          </Button>
        </Box>
        {locationError && <Alert severity="warning">{locationError}</Alert>}
      </Box>

      {shops.isError && (
        <Alert severity="error" action={<Button onClick={() => shops.refetch()}>Retry</Button>}>
          {shops.error.message}
        </Alert>
      )}
      {search && shops.isLoading && <Skeleton variant="rounded" height={90} />}
      {search && shops.isSuccess && (
        <>
          <Typography sx={muted}>
            {results.length
              ? `In stock at ${available} of ${results.length} ${results.length === 1 ? "shop" : "shops"} within ${search.km} km, nearest first`
              : `No shops within ${search.km} km list this product. Try a larger distance.`}
          </Typography>
          {results.map((shop) => <ShopRow key={shop.id} shop={shop} />)}
        </>
      )}
    </Box>
  );
}

export default function ProductPage() {
  const { productId } = useParams();
  const product = useProduct(productId);
  const data = product.data;
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWatchOpen, setIsWatchOpen] = useState(false);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Box sx={{ maxWidth: 960, mx: "auto", px: { xs: 2, md: "40px" }, pt: "36px", pb: "40px" }}>
        <Typography sx={muted}>
          <Link component={RouterLink} to="/community/products">Products</Link>
          &nbsp;&nbsp;/&nbsp;&nbsp;{data?.name ?? "Product"}
        </Typography>

        {product.isError && (
          <Alert severity="error" sx={{ mt: 3 }} action={<Button onClick={() => product.refetch()}>Retry</Button>}>
            {product.error.message}
          </Alert>
        )}
        {product.isLoading && <Skeleton variant="rounded" height={320} sx={{ mt: 3 }} />}

        {data && (
          <>
            <Box sx={{ ...cardSx, mt: 3, display: "grid", gap: "28px", gridTemplateColumns: { xs: "1fr", md: "320px minmax(0, 1fr)" } }}>
              {data.imageUrl ? (
                <Box component="img" src={data.imageUrl} alt={data.name} sx={{ width: "100%", height: 320, objectFit: "contain" }} />
              ) : (
                <Box sx={{ height: 320, display: "grid", placeItems: "center", bgcolor: colors.blush, borderRadius: "8px", color: "text.secondary" }}>
                  <ImageOutlinedIcon fontSize="large" />
                </Box>
              )}
              <Box sx={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 }}>
                <Typography sx={muted}>{data.category?.name}</Typography>
                <Typography component="h1" sx={{ fontSize: 30, fontWeight: 600, overflowWrap: "anywhere" }}>
                  {data.name}
                </Typography>
                <Typography sx={{ fontSize: 14 }}>
                  <b>Brand:</b> {data.brand || "Not specified"}
                  <br />
                  <b>Unit:</b> {data.unit}
                </Typography>
                <Typography sx={{ fontSize: 14, color: "text.secondary", whiteSpace: "pre-wrap" }}>
                  {data.description || "No description yet."}
                </Typography>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: "12px", mt: "auto" }}>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<ShoppingCartOutlinedIcon />}
                    onClick={() => setIsCartOpen(true)}
                  >
                    Add to Cart
                  </Button>
                  <Button
                    variant="outlined"
                    startIcon={<VisibilityOutlinedIcon />}
                    onClick={() => setIsWatchOpen(true)}
                  >
                    Watch
                  </Button>
                </Box>
              </Box>
            </Box>
            <ProductShopList productId={productId} />
            <ShopFinder key={productId} productId={productId} />
          </>
        )}
      </Box>
      {isCartOpen && (
        <AddToCart product={data} onClose={() => setIsCartOpen(false)} />
      )}
      {isWatchOpen && (
        <AddToWatch product={data} onClose={() => setIsWatchOpen(false)} />
      )}
    </Box>
  );
}
