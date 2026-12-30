import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import {
  useRemoveWatch,
  useSaveWatch,
  useWatch,
} from "../../api/watch.api";

const MAX_PRICE = 99999999.99; // matches Decimal(10, 2) on Watch.price
const MAX_DISTANCE_KM = 100;   // matches MAX_DISTANCE_KM in watch.service.js

export default function AddToWatch({ product, onClose }) {
  const { data: watch, isLoading, error } = useWatch(product.id);
  const saveWatch = useSaveWatch();
  const removeWatch = useRemoveWatch();

  // Keep input values as strings so the user can clear or edit fields freely
  const [form, setForm] = useState({ price: "", lat: "", lng: "", km: "5" });
  const [locationError, setLocationError] = useState("");

  // Pre-fill the form when editing an existing watch for this product
  useEffect(() => {
    if (!watch) return;
    setForm({
      price: String(watch.price),
      lat: String(watch.latitude),
      lng: String(watch.longitude),
      km: String(watch.distanceKm),
    });
  }, [watch]);

  // Convert to numbers for validation and API submission (WatchService rejects strings)
  const price = Number(form.price);
  const lat = Number(form.lat);
  const lng = Number(form.lng);
  const km = Number(form.km);

  // Check for empty strings explicitly because Number("") becomes 0
  const isValid =
    form.price.trim() !== "" &&
    form.lat.trim() !== "" &&
    form.lng.trim() !== "" &&
    form.km.trim() !== "" &&
    Number.isFinite(price) && price > 0 && price <= MAX_PRICE &&
    Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    Number.isFinite(lng) && Math.abs(lng) <= 180 &&
    Number.isFinite(km) && km > 0 && km <= MAX_DISTANCE_KM;

  const useMyLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser. Enter it by hand.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setForm((current) => ({
          ...current,
          // 6 decimal places matches Decimal(9, 6) in schema.prisma
          lat: coords.latitude.toFixed(6),
          lng: coords.longitude.toFixed(6),
        })),
      () => setLocationError("Couldn't get your location. Enter it by hand."),
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault(); // stops the form from reloading the page
    if (!isValid) return;

    // Close the dialog only after the watch is saved (PUT upsert)
    saveWatch.mutate(
      {
        productId: product.id,
        price,
        latitude: lat,
        longitude: lng,
        distanceKm: km,
      },
      { onSuccess: onClose },
    );
  };

  const handleRemove = () => {
    // deleteWatch in watch.api.js takes productId directly (not an object)
    removeWatch.mutate(product.id, { onSuccess: onClose });
  };

  // Whichever of the three requests failed, if any
  const failed = error ?? saveWatch.error ?? removeWatch.error;
  const isBusy = saveWatch.isPending || removeWatch.isPending;

  // Reusable numeric input for the form fields
  const field = (key, label) => (
    <TextField
      fullWidth
      label={label}
      type="number"
      value={form[key]}
      onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      slotProps={{ htmlInput: { step: "any" } }}
    />
  );

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>
        {watch ? `Edit watch for ${product.name}` : `Watch ${product.name}`}
      </DialogTitle>

      <DialogContent>
        {failed && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {failed.message}
          </Alert>
        )}

        {isLoading ? (
          <Typography>Loading watch settings…</Typography>
        ) : (
          // Hide the form while loading so useEffect won't overwrite early typing
          <Box
            id="add-to-watch-form"
            component="form"
            noValidate
            onSubmit={handleSubmit}
            sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}
          >
            <Typography variant="body2" color="text.secondary">
              Get an email when a new purchase post has this product at or below
              your target price within your chosen distance.
            </Typography>

            {field("price", "Target price")}

            <Box sx={{ display: "flex", gap: 1 }}>
              {field("lat", "Latitude")}
              {field("lng", "Longitude")}
            </Box>

            <Button
              variant="outlined"
              startIcon={<MyLocationIcon />}
              onClick={useMyLocation}
              disabled={isBusy}
            >
              Use my location
            </Button>

            {locationError && <Alert severity="warning">{locationError}</Alert>}

            {field("km", "Distance (km)")}
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        {watch && (
          <Button
            color="error"
            onClick={handleRemove}
            disabled={isBusy}
            sx={{ mr: "auto" }} // pushes Remove to the left side
          >
            Remove watch
          </Button>
        )}
        <Button onClick={onClose} disabled={isBusy}>
          Cancel
        </Button>
        {/* Linked via form="..." so Submit stays aligned in DialogActions */}
        <Button
          type="submit"
          form="add-to-watch-form"
          variant="contained"
          disabled={!isValid || isLoading || isBusy}
        >
          {watch ? "Update watch" : "Save watch"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
