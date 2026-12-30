import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  IconButton,
  Link,
  TextField,
  Typography,
} from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import { colors } from "../../../theme";
import { useRemoveWatch, useUpdateWatch } from "../../api/watch.api";
import { useProductPriceRange } from "../../api/product.api";
import { formatPrice, priceLabel } from "../products/format";

const MAX_PRICE = 99999999.99; // matches Decimal(10, 2) on Watch.price
const MAX_DISTANCE_KM = 100;   // matches MAX_DISTANCE_KM in watch.service.js

// Keep inputs as strings so the user can clear or edit digits freely while typing
function toForm(watch) {
  return {
    price: String(watch.price),
    lat: String(watch.latitude),
    lng: String(watch.longitude),
    km: String(watch.distanceKm),
  };
}

// Explicitly reject blank strings because Number("") evaluates to 0
const isNumber = (value) => value.trim() !== "" && Number.isFinite(Number(value));

export default function WatchCard({ watch }) {
  const { product } = watch;
  const priceRange = useProductPriceRange(product.id);
  const updateWatch = useUpdateWatch();
  const removeWatch = useRemoveWatch();

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(() => toForm(watch));
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");

  // Seed the form from the latest server values whenever editing begins
  const startEditing = () => {
    setForm(toForm(watch));
    setLocationError("");
    updateWatch.reset(); // clear any old error from a previous attempt
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setLocationError("");
    updateWatch.reset();
    setIsEditing(false);
  };

  // Convert strings to numbers for validation and API calls (WatchService rejects strings)
  const price = Number(form.price);
  const lat = Number(form.lat);
  const lng = Number(form.lng);
  const km = Number(form.km);

  const isValid =
    isNumber(form.price) && price > 0 && price <= MAX_PRICE &&
    isNumber(form.lat) && Math.abs(lat) <= 90 &&
    isNumber(form.lng) && Math.abs(lng) <= 180 &&
    isNumber(form.km) && km > 0 && km <= MAX_DISTANCE_KM;

  const useMyLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Your browser can't share a location. Enter it by hand.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // Functional updater keeps price/km edits made while waiting for GPS
        setForm((current) => ({
          ...current,
          lat: coords.latitude.toFixed(6), // matches Decimal(9, 6) in schema.prisma
          lng: coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      () => {
        setLocationError("Couldn't get your location. Allow access or enter it by hand.");
        setLocating(false);
      },
      { timeout: 10000 }, // stop waiting after 10 seconds instead of hanging
    );
  };

  const saveChanges = (event) => {
    event.preventDefault(); // stops the form from reloading the page
    if (!isValid) return;

    // Build a partial payload with only changed fields so PATCH matches its purpose
    const changes = {};
    if (price !== watch.price) changes.price = price;
    if (lat !== watch.latitude) changes.latitude = lat;
    if (lng !== watch.longitude) changes.longitude = lng;
    if (km !== watch.distanceKm) changes.distanceKm = km;

    // Nothing changed — close edit mode without firing an unnecessary request
    if (Object.keys(changes).length === 0) {
      setIsEditing(false);
      return;
    }

    updateWatch.mutate(
      { productId: watch.productId, ...changes },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  const handleDelete = () => {
    // Deleting can't be undone, so ask first (matches CartCard)
    if (window.confirm(`Stop watching "${product.name}"?`)) {
      removeWatch.mutate(watch.productId);
    }
  };

  const field = (key, label) => (
    <TextField
      size="small"
      label={label}
      type="number"
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      slotProps={{ htmlInput: { step: "any" } }}
      sx={{ flex: "1 1 130px" }}
    />
  );

  const meta = [product.brand, product.unit].filter(Boolean).join(" · ");

  return (
    <Box
      sx={{
        p: 2,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: "10px",
      }}
    >
      {/* Top row: image, product info, edit & delete controls */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        {product.imageUrl ? (
          <Box
            component="img"
            src={product.imageUrl}
            alt=""
            sx={{ width: 72, height: 72, borderRadius: "8px", objectFit: "cover" }}
          />
        ) : (
          <Box
            sx={{
              width: 72,
              height: 72,
              borderRadius: "8px",
              display: "grid",
              placeItems: "center",
              bgcolor: colors.blush,
              color: "text.secondary",
            }}
          >
            <ImageOutlinedIcon />
          </Box>
        )}

        {/* flex: 1 pushes Edit and Delete to the right */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Link
            component={RouterLink}
            to={`/community/products/${product.id}`}
            sx={{ fontSize: 18, fontWeight: 600, overflowWrap: "anywhere" }}
          >
            {product.name}
          </Link>
          {meta && (
            <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
              {meta}
            </Typography>
          )}
          <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
            Current price: {priceLabel(priceRange.data ?? { price: product.sourcePrice })}
          </Typography>

          {updateWatch.isError && (
            <Typography color="error" sx={{ fontSize: 12 }}>
              {updateWatch.error.message}
            </Typography>
          )}
          {removeWatch.isError && (
            <Typography color="error" sx={{ fontSize: 12 }}>
              {removeWatch.error.message}
            </Typography>
          )}
        </Box>

        {!isEditing && (
          <Button
            variant="outlined"
            size="small"
            startIcon={<EditOutlinedIcon />}
            onClick={startEditing}
          >
            Edit
          </Button>
        )}

        <IconButton
          color="error"
          aria-label={`Remove ${product.name} from watch list`}
          onClick={handleDelete}
          disabled={removeWatch.isPending}
        >
          <DeleteOutlinedIcon />
        </IconButton>
      </Box>

      {/* Bottom section: watch details or inline edit form */}
      <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
        {isEditing ? (
          <Box
            component="form"
            noValidate
            onSubmit={saveChanges}
            onKeyDown={(e) => e.key === "Escape" && cancelEditing()}
            sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
          >
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
              {field("price", "Target price")}
              {field("km", "Distance (km, up to 100)")}
            </Box>

            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
              {field("lat", "Latitude")}
              {field("lng", "Longitude")}
              <Button
                variant="outlined"
                startIcon={<MyLocationIcon />}
                onClick={useMyLocation}
                disabled={locating || updateWatch.isPending}
              >
                {locating ? "Locating…" : "Use my location"}
              </Button>
            </Box>

            {locationError && <Alert severity="warning">{locationError}</Alert>}

            <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
              <Button
                onClick={cancelEditing}
                disabled={updateWatch.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                startIcon={<CheckIcon />}
                disabled={!isValid || updateWatch.isPending || locating}
              >
                {updateWatch.isPending ? "Saving…" : "Save changes"}
              </Button>
            </Box>
          </Box>
        ) : (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
            <Box>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                Target price
              </Typography>
              <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                {formatPrice(watch.price)}
              </Typography>
            </Box>
            <Box>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                Distance
              </Typography>
              <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                {watch.distanceKm} km
              </Typography>
            </Box>
            <Box>
              <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                Location
              </Typography>
              <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                {watch.latitude}, {watch.longitude}
              </Typography>
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
