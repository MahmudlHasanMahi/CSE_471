import { useState } from "react";
import { useParams } from "react-router-dom";
import { Alert, Box, Button, Skeleton, TextField, Typography } from "@mui/material";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import MapIcon from '@mui/icons-material/Map';
import { useListCarts } from "../../api/cart.api";
import { priceLabel } from "../products/format";
import CartProductCard from "./CartProductCard";
import CartShopList from "./CartShopList";

const cardSx = {
  p: 2,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
};

// builds google maps url
function buildMapsUrl(origin, shops) {
  if (!shops.length) return;

  // Deduplicate (same shop picked for multiple products) and sort closest first
  const stops = [...new Map(shops.map((s) => [s.id, s])).values()]
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .map((s) => `${s.latitude},${s.longitude}`);

  const params = new URLSearchParams({
    api: "1",
    origin: `${origin.lat},${origin.lng}`,
    destination: stops.pop(),
  });
  if (stops.length) params.set("waypoints", stops.join("|"));

  return `https://www.google.com/maps/dir/?${params}`;
}

export default function CartPage() {
  const { cartId } = useParams();
  const { data: carts = [], isLoading, isError, error } = useListCarts();
  const cart = carts.find((c) => c.id === cartId);

  const [form, setForm] = useState({ lat: "", lng: "", km: "5" }); // what is typed
  const [search, setSearch] = useState(null); // what was submitted
  const [selected, setSelected] = useState({}); // { productId: shop }
  const [quantities, setQuantities] = useState({}); // { productId: number }, 1 if missing
  const [locationError, setLocationError] = useState("");

  const lat = Number(form.lat);
  const lng = Number(form.lng);
  const km = Number(form.km);
  const isValid =
    form.lat !== "" && form.lng !== "" &&
    Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && km > 0 && km <= 100;

  const useMyLocation = () => {
    setLocationError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setForm((current) => ({
          ...current,
          lat: coords.latitude.toFixed(6),
          lng: coords.longitude.toFixed(6),
        })),
      () => setLocationError("Couldn't get your location. Enter it by hand."),
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault(); // stops the form from reloading the page
    if (!isValid) return;
    setSearch({ lat, lng, km });
    setSelected({}); // old choices may not be in the new results
  };

  // one input of the form
  const field = (key, label) => (
    <TextField
      label={label}
      type="number"
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      slotProps={{ htmlInput: { step: "any" } }}
      sx={{ flex: "1 1 140px" }}
    />
  );

  if (isLoading) return <Skeleton variant="rounded" height={300} sx={{ m: 4 }} />;
  if (isError) return <Alert severity="error" sx={{ m: 4 }}>{error.message}</Alert>;
  if (!cart) return <Alert severity="warning" sx={{ m: 4 }}>Cart not found.</Alert>;

  // total of the selected shops, counting only products still in the cart
  const quantityOf = (productId) => quantities[productId] ?? 1;
  const chosen = cart.products.filter((p) => selected[p.id]);
  const total = {
    minPrice: chosen.reduce((sum, p) => sum + selected[p.id].minPrice * quantityOf(p.id), 0),
    maxPrice: chosen.reduce((sum, p) => sum + selected[p.id].maxPrice * quantityOf(p.id), 0),
  };
  const mapUrl = buildMapsUrl(search, chosen.map((p) => selected[p.id])); // Google Map Url

  return (
    <Box sx={{ maxWidth: 800, mx: "auto", px: 2, py: 4, display: "flex", flexDirection: "column", gap: 3 }}>
      <Typography component="h1" sx={{ fontSize: 30, fontWeight: 600 }}>
        {cart.name}
      </Typography>

      {/* Location and range */}
      <Box component="form" noValidate onSubmit={handleSubmit} sx={{ ...cardSx, display: "flex", flexWrap: "wrap", gap: 2 }}>
        {field("lat", "Latitude")}
        {field("lng", "Longitude")}
        {field("km", "Range (km)")}
        <Button variant="outlined" startIcon={<MyLocationIcon />} onClick={useMyLocation}>
          Use my location
        </Button>
        <Button type="submit" variant="contained" disabled={!isValid}>
          Find shops
        </Button>
        {locationError && <Alert severity="warning" sx={{ width: "100%" }}>{locationError}</Alert>}
      </Box>

      {/* Products, each with its shop list */}
      {cart.products.length === 0 && (
        <Typography sx={{ color: "text.secondary" }}>This cart has no products yet.</Typography>
      )}
      {cart.products.map((product) => (
        <Box key={product.id} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <CartProductCard
            cartId={cart.id}
            product={product}
            quantity={quantityOf(product.id)}
            onQuantityChange={(value) => setQuantities({ ...quantities, [product.id]: value })}
          />
          <CartShopList
            productId={product.id}
            lat={search?.lat}
            lng={search?.lng}
            km={search?.km}
            selectedShopId={selected[product.id]?.id}
            onSelect={(shop) => setSelected({ ...selected, [product.id]: shop })}
          />
        </Box>
      ))}

      {/* Total */}
      <Box sx={{ ...cardSx, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Box>
          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
            Total for {chosen.length} of {cart.products.length} products
          </Typography>
          <Typography sx={{ fontSize: 24, fontWeight: 600 }}>
            {chosen.length ? priceLabel(total) : "Select shops to see the total"}
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="secondary"
          component="a"
          href={mapUrl}
          target="_blank"
          rel="noopener noreferrer"
          disabled={!mapUrl}
        >
          Show Map
          <MapIcon/>
        </Button>
      </Box>
    </Box>
  );
}
