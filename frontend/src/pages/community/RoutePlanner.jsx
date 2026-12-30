import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Container,
  FormControlLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { usePlanRoute } from "../../api/route-planner.api";
import { useGetShops } from "../../api/shop.api";

const DEFAULT_START = { latitude: "23.7806", longitude: "90.4070", address: "Dhaka" };

function RouteMap({ route }) {
  const points = (route.geometry?.coordinates ?? []).map(([longitude, latitude]) => [latitude, longitude]);
  const center = points[0] ?? [23.7806, 90.4070];
  return (
    <Box sx={{ height: { xs: 340, md: 480 }, borderRadius: 2, overflow: "hidden", border: 1, borderColor: "divider" }}>
      <MapContainer center={center} zoom={13} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {points.length > 1 && <Polyline positions={points} pathOptions={{ color: "#572C46", weight: 5 }} />}
        <CircleMarker center={center} radius={9} pathOptions={{ color: "#2e7d32", fillColor: "#66bb6a", fillOpacity: 1 }}>
          <Popup>Starting location</Popup>
        </CircleMarker>
        {(route.stops ?? []).map((stop, index) => (
          <CircleMarker
            key={stop.shop?.id ?? index}
            center={[Number(stop.shop.latitude), Number(stop.shop.longitude)]}
            radius={8}
            pathOptions={{ color: "#572C46", fillColor: "#F8D347", fillOpacity: 1 }}
          >
            <Popup>{index + 1}. {stop.shop?.name ?? "Selected shop"}</Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </Box>
  );
}

export default function RoutePlanner() {
  const shops = useGetShops();
  const plan = usePlanRoute();
  const [start, setStart] = useState(DEFAULT_START);
  const [shopIds, setShopIds] = useState([]);
  const [travelMode, setTravelMode] = useState("driving");
  const [formError, setFormError] = useState("");
  const mappedShops = (shops.data ?? []).filter((shop) => shop.latitude != null && shop.longitude != null);
  // Match the backend's registered-shop eligibility so closed, pending, and
  // hidden records never appear as selectable route stops.
  const availableShops = mappedShops.filter(
    (shop) => shop.isActive !== false && shop.status === "active",
  );
  const unavailableShops = mappedShops.filter(
    (shop) => !availableShops.some((available) => available.id === shop.id),
  );
  const selectedShops = availableShops.filter((shop) => shopIds.includes(shop.id));

  function toggleShop(id) {
    setFormError("");
    plan.reset();
    setShopIds((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  function submit(event) {
    event.preventDefault();
    setFormError("");
    const latitude = Number(start.latitude);
    const longitude = Number(start.longitude);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      setFormError("Enter valid starting latitude and longitude values.");
      return;
    }
    if (!shopIds.length) {
      setFormError("Select at least one shop.");
      return;
    }
    plan.mutate({ start: { latitude, longitude, address: start.address }, shopIds, travelMode });
  }

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1" fontWeight={800}>Multi-shop route planner</Typography>
          <Typography color="text.secondary">Choose registered shops and get a route with distance, duration, and an interactive map.</Typography>
        </Box>
        <Paper component="form" onSubmit={submit} onInput={() => { setFormError(""); plan.reset(); }} variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
          <Stack spacing={2.5}>
            <Typography variant="h6" fontWeight={700}>Starting location</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField label="Latitude" type="number" value={start.latitude} onChange={(e) => setStart((current) => ({ ...current, latitude: e.target.value }))} inputProps={{ step: "any", min: -90, max: 90 }} required fullWidth />
              <TextField label="Longitude" type="number" value={start.longitude} onChange={(e) => setStart((current) => ({ ...current, longitude: e.target.value }))} inputProps={{ step: "any", min: -180, max: 180 }} required fullWidth />
              <TextField label="Address (optional)" value={start.address} onChange={(e) => setStart((current) => ({ ...current, address: e.target.value }))} fullWidth />
            </Stack>
            <Select value={travelMode} onChange={(e) => { plan.reset(); setTravelMode(e.target.value); }} sx={{ maxWidth: 250 }} aria-label="Travel mode">
              <MenuItem value="driving">Driving</MenuItem>
              <MenuItem value="walking">Walking</MenuItem>
              <MenuItem value="bicycling">Bicycling</MenuItem>
            </Select>
            <Typography variant="h6" fontWeight={700}>Select registered shops</Typography>
            {shops.isError && <Alert severity="error">{shops.error.message}</Alert>}
            {!availableShops.length && shops.isSuccess && <Alert severity="info">No registered shops with map coordinates are available.</Alert>}
            <Box sx={{ display: "grid", gap: 0.5, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" } }}>
              {mappedShops.map((shop) => {
                const selectable = availableShops.some((available) => available.id === shop.id);
                return (
                <FormControlLabel
                  key={shop.id}
                  control={<Checkbox disabled={!selectable} checked={shopIds.includes(shop.id)} onChange={() => toggleShop(shop.id)} />}
                  label={`${shop.name} · ${shop.location}${selectable ? "" : ` (${shop.status || "unavailable"})`}`}
                />
                );
              })}
            </Box>
            {unavailableShops.length > 0 && (
              <Alert severity="info">
                {unavailableShops.length} other shop{unavailableShops.length === 1 ? " is" : "s are"} not selectable because the record is not active and registered yet.
              </Alert>
            )}
            {formError && <Alert severity="warning">{formError}</Alert>}
            {plan.isError && <Alert severity="error">{plan.error.message}</Alert>}
            <Button type="submit" variant="contained" disabled={plan.isPending || !availableShops.length} sx={{ alignSelf: "flex-start" }}>
              {plan.isPending ? "Calculating route…" : "Plan route"}
            </Button>
          </Stack>
        </Paper>
        {plan.data && (
          <Stack spacing={2}>
            <Alert severity="success">
              Route distance: {(Number(plan.data.totalDistanceM) / 1000).toFixed(2)} km · Duration: {Math.round(Number(plan.data.totalDurationS) / 60)} minutes
            </Alert>
            <RouteMap route={plan.data} />
            <Typography variant="body2" color="text.secondary">
              {selectedShops.length} selected shop{selectedShops.length === 1 ? "" : "s"} connected from {plan.data.start?.address || "the starting coordinates"}.
            </Typography>
          </Stack>
        )}
      </Stack>
    </Container>
  );
}
