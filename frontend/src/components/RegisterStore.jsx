import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  InputBase,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useReverseGeocode } from "../api/location";
import { useCreateShop } from "../api/shop.api";

const CATEGORY_SUGGESTIONS = [
  "Grocery",
  "Mini mart",
  "Fruits & vegetables",
  "Fish & meat",
  "Dairy",
  "Bakery",
  "Pharmacy",
  "Household goods",
  "Other",
];
const EMPTY_FORM = {
  name: "",
  category: "",
  phone: "",
  shopType: "physical",
  location: "",
  address: "",
  latitude: "",
  longitude: "",
};

function validate({
  name,
  category,
  phone,
  shopType,
  location,
  address,
  latitude,
  longitude,
}) {
  const errors = {};
  if (!name.trim()) errors.name = "Enter the store name.";
  if (!category.trim()) errors.category = "Enter a category.";
  if (!/^(\+?88)?01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ""))) {
    errors.phone = "Enter a valid mobile number, such as 01711000000.";
  }
  if (!["physical", "online"].includes(shopType)) {
    errors.shopType = "Choose a shop type.";
  }
  if (!location.trim()) errors.location = "Enter the area or location.";
  if (!address.trim()) errors.address = "Enter the store address.";

  const hasLatitude = Boolean(latitude.trim());
  const hasLongitude = Boolean(longitude.trim());
  if (hasLatitude && hasLongitude) {
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || Math.abs(lat) > 90) {
      errors.latitude = "Enter a latitude between -90 and 90.";
    }
    if (!Number.isFinite(lng) || Math.abs(lng) > 180) {
      errors.longitude = "Enter a longitude between -180 and 180.";
    }
  } else if (hasLatitude || hasLongitude) {
    errors.latitude = "Enter both latitude and longitude.";
    errors.longitude = "Enter both latitude and longitude.";
  }

  return errors;
}

const panelSx = {
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
};
const buttonSx = {
  height: 42,
  px: "20px",
  borderRadius: "7px",
  fontSize: 13,
  fontWeight: 600,
  textTransform: "none",
};
const cancelSx = { ...buttonSx, color: "primary.main", borderColor: "divider" };
const labelSx = {
  mb: "9px",
  fontSize: 13,
  fontWeight: 600,
  color: "primary.main",
};

function Field({ label, error, sx, ...inputProps }) {
  return (
    <Box component="label" sx={{ display: "block", ...sx }}>
      <Typography sx={labelSx}>{label}</Typography>
      <InputBase
        fullWidth
        {...inputProps}
        sx={{
          minHeight: 44,
          px: "12px",
          fontSize: 14,
          border: 1,
          borderColor: error ? "error.main" : "divider",
          borderRadius: "9px",
          "&:focus-within": {
            borderColor: error ? "error.main" : "primary.main",
          },
        }}
      />
      {error && (
        <Typography
          role="alert"
          sx={{ mt: "5px", fontSize: 12, color: "error.main" }}
        >
          {error}
        </Typography>
      )}
    </Box>
  );
}

export default function RegisterStore() {
  const [values, setValues] = useState(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [geoMessage, setGeoMessage] = useState("");
  const [locating, setLocating] = useState(false);
  const [done, setDone] = useState(false);
  const createShop = useCreateShop();
  const { mutate: lookupAddress, isPending: lookingUp } = useReverseGeocode();
  const errors = submitted ? validate(values) : {};
  const locatingBusy = locating || lookingUp;

  const bind = (key) => ({
    name: key,
    value: values[key],
    error: errors[key],
    disabled: createShop.isPending,
    onChange: (e) => {
      setValues((current) => ({ ...current, [key]: e.target.value }));
      setSaveError("");
    },
  });

  const fillCurrentLocation = () => {
    setGeoMessage("");
    if (!navigator.geolocation) {
      setGeoMessage(
        "Location isn't supported in this browser. Enter the coordinates manually.",
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const { latitude, longitude } = coords;
        setValues((current) => ({
          ...current,
          latitude: latitude.toFixed(6),
          longitude: longitude.toFixed(6),
        }));

        lookupAddress(
          { lat: latitude, lon: longitude },
          {
            onSuccess: (address) => {
              setValues((current) => ({
                ...current,
                location: current.location.trim() || address,
                address: current.address.trim() || address,
              }));
              setGeoMessage("Location added from your device.");
            },
            onError: () => {
              setGeoMessage(
                "Coordinates added. Enter the area and address manually.",
              );
            },
          },
        );
      },
      (error) => {
        setLocating(false);
        setGeoMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Enter the coordinates manually."
            : "Could not get your location. Enter the coordinates manually.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    setSaveError("");
    if (Object.keys(validate(values)).length > 0) return;

    try {
      await createShop.mutateAsync({
        name: values.name.trim(),
        category: values.category.trim(),
        phone: values.phone.trim(),
        shopType: values.shopType,
        location: values.location.trim(),
        address: values.address.trim(),
        latitude: values.latitude.trim() ? Number(values.latitude) : null,
        longitude: values.longitude.trim() ? Number(values.longitude) : null,
        status: "pending",
      });
      setDone(true);
    } catch (error) {
      setSaveError(error.message || "Could not register the store.");
    }
  };

  return (
    <Box
      sx={{
        maxWidth: 1280,
        mx: "auto",
        px: { xs: 2, md: "40px" },
        pt: "36px",
        pb: "40px",
      }}
    >
      <Typography
        component="h1"
        sx={{
          fontSize: 32,
          fontWeight: 700,
          lineHeight: "45px",
          color: "primary.main",
        }}
      >
        Register New Store
      </Typography>
      <Typography sx={{ mt: "6px", fontSize: 14, color: "text.secondary" }}>
        Add a new store to your seller account.
      </Typography>

      <Box
        sx={{
          display: "grid",
          gap: "20px",
          mt: "24px",
          alignItems: "start",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "minmax(0, 1fr) 260px",
          },
        }}
      >
        {done ? (
          <Box sx={{ ...panelSx, p: "32px" }}>
            <Typography
              component="h2"
              role="status"
              sx={{ fontSize: 18, fontWeight: 700, color: "primary.main" }}
            >
              Store submitted
            </Typography>
            <Typography
              sx={{
                mt: "8px",
                mb: "20px",
                fontSize: 14,
                color: "text.secondary",
              }}
            >
              {values.name} is waiting for verification.
            </Typography>
            <Button
              component={RouterLink}
              to="/seller/my-stores"
              variant="contained"
              sx={buttonSx}
            >
              Go to My Stores
            </Button>
          </Box>
        ) : (
          <Box
            component="form"
            noValidate
            onSubmit={handleSubmit}
            sx={{ ...panelSx, p: { xs: "20px", sm: "28px" } }}
          >
            {saveError && (
              <Alert severity="error" sx={{ mb: "20px" }} role="alert">
                {saveError}
              </Alert>
            )}

            <Box
              sx={{
                display: "grid",
                gap: "18px",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  sm: "repeat(2, minmax(0, 1fr))",
                },
              }}
            >
              <Field
                label="Store name"
                placeholder="e.g. Karim General Store"
                sx={{ gridColumn: "1 / -1" }}
                {...bind("name")}
              />
              <Field
                label="Category"
                placeholder="e.g. Grocery"
                inputProps={{ list: "store-categories" }}
                {...bind("category")}
              />
              <Field
                label="Phone number"
                type="tel"
                placeholder="01XXXXXXXXX"
                {...bind("phone")}
              />
              <Box>
                <Typography sx={labelSx}>Shop type</Typography>
                <TextField
                  select
                  fullWidth
                  value={values.shopType}
                  onChange={(e) => {
                    setValues((current) => ({
                      ...current,
                      shopType: e.target.value,
                    }));
                    setSaveError("");
                  }}
                  disabled={createShop.isPending}
                  error={Boolean(errors.shopType)}
                  helperText={errors.shopType}
                  sx={{
                    "& .MuiOutlinedInput-root": { height: 44 },
                  }}
                >
                  <MenuItem value="physical">Physical store</MenuItem>
                  <MenuItem value="online">Online store</MenuItem>
                </TextField>
              </Box>
              <Field
                label="Area / location"
                placeholder="e.g. Mirpur 10, Dhaka"
                {...bind("location")}
              />
              <Field
                label="Full address"
                placeholder="House, road, area, city"
                multiline
                minRows={3}
                sx={{ gridColumn: "1 / -1" }}
                {...bind("address")}
              />

              <Box sx={{ gridColumn: "1 / -1" }}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.5,
                    mb: "9px",
                  }}
                >
                  <Typography sx={{ ...labelSx, mb: 0 }}>
                    Coordinates (optional)
                  </Typography>
                  <Button
                    type="button"
                    variant="outlined"
                    onClick={fillCurrentLocation}
                    disabled={locatingBusy || createShop.isPending}
                    startIcon={
                      locatingBusy ? (
                        <CircularProgress size={14} color="inherit" />
                      ) : null
                    }
                    sx={{
                      height: 32,
                      px: "12px",
                      fontSize: 12,
                      fontWeight: 600,
                      color: "primary.main",
                      borderColor: "divider",
                    }}
                  >
                    {locatingBusy ? "Locating..." : "Use my location"}
                  </Button>
                </Box>
                <Box
                  sx={{
                    display: "grid",
                    gap: "12px",
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  }}
                >
                  <Field
                    label="Latitude"
                    placeholder="e.g. 23.806900"
                    inputMode="decimal"
                    aria-label="Latitude"
                    {...bind("latitude")}
                  />
                  <Field
                    label="Longitude"
                    placeholder="e.g. 90.368700"
                    inputMode="decimal"
                    aria-label="Longitude"
                    {...bind("longitude")}
                  />
                </Box>
                {geoMessage && (
                  <Typography
                    role="status"
                    sx={{
                      mt: "6px",
                      fontSize: 12,
                      color: errors.latitude
                        ? "error.main"
                        : "text.secondary",
                    }}
                  >
                    {geoMessage}
                  </Typography>
                )}
              </Box>
            </Box>
            <datalist id="store-categories">
              {CATEGORY_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>

            <Box
              sx={{
                display: "flex",
                justifyContent: "flex-end",
                gap: "12px",
                mt: "24px",
              }}
            >
              <Button
                component={RouterLink}
                to="/seller/my-stores"
                variant="outlined"
                sx={cancelSx}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={createShop.isPending}
                sx={buttonSx}
              >
                {createShop.isPending ? "Submitting..." : "Register store"}
              </Button>
            </Box>
          </Box>
        )}

        <Box
          component="aside"
          sx={{ ...panelSx, p: "18px", bgcolor: "#FEF9EC" }}
        >
          <Typography
            component="h2"
            sx={{
              mb: "10px",
              fontSize: 15,
              fontWeight: 600,
              color: "primary.main",
            }}
          >
            What happens next
          </Typography>
          <Typography
            sx={{ fontSize: 12, lineHeight: "20px", color: "text.secondary" }}
          >
            New stores start as pending. You can manage inventory after an admin
            verifies the store.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
