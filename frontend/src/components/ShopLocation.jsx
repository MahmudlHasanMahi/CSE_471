import { useEffect, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import {
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Divider,
  LinearProgress,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { colors } from "../../theme";
import { useReverseGeocode } from "../api/location";
import { useSearchShops } from "../api/shop.api";

// Light outlined button used next to the inputs
const softButton = {
  height: 52,
  px: 3,
  whiteSpace: "nowrap",
  color: "primary.main",
  borderColor: colors.border,
  bgcolor: "background.paper",
};

const GEO_OPTIONS = { enableHighAccuracy: true, timeout: 10000 };
const MIN_SEARCH_CHARS = 2;
const SEARCH_DELAY_MS = 300;

// Returns `value` only after it has stopped changing for `delay` ms
function useDebouncedValue(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function ShopLocationStep({
  form,
  onChange,
  onBack,
  onNext,
  shopError,
  locationError: locationFieldError,
}) {
  const [locationError, setLocationError] = useState("");
  const [locating, setLocating] = useState(false); // waiting for the browser
  const { mutate: lookupAddress, isPending: lookingUp } = useReverseGeocode();

  // Shop suggestions: search only after the user pauses typing
  const shopText = form.shop ?? "";
  const debouncedShop = useDebouncedValue(shopText, SEARCH_DELAY_MS);
  const searchTerm = debouncedShop.trim();
  const canSearch = searchTerm.length >= MIN_SEARCH_CHARS;
  const {
    data,
    isFetching: searching,
    isError: searchFailed,
  } = useSearchShops(searchTerm, {
    enabled: canSearch, // overrides the hook's default (any non-empty text)
    placeholderData: keepPreviousData, // keeps the list steady between keystrokes
    staleTime: 30_000,
  });
  // Accept either a plain array or a paginated { items } response
  const results = Array.isArray(data) ? data : (data?.items ?? []);

  // Ignore leftover results from a previous (longer) search term
  const suggestions = canSearch ? results : [];
  const noMatches =
    canSearch &&
    debouncedShop === shopText && // typing has settled
    !searching &&
    !searchFailed &&
    suggestions.length === 0;

  const shopHelperText =
    shopError ||
    (searchFailed
      ? "Couldn't load suggestions. You can still type the shop name."
      : noMatches
        ? "No matching shops found. You can still use what you typed."
        : "");

  const busy = locating || lookingUp;
  const statusText = locating
    ? "Getting your position…"
    : "Finding your address…";

  // Picking an existing shop remembers its id so the backend can reuse it,
  // and copies its location/coordinates onto the post.
  const handleSelectShop = (_, option) => {
    if (!option || typeof option === "string") return;
    onChange("shop", option.name);
    onChange("shopId", option.id);
    const place = option.location || option.address;
    if (place) onChange("location", place);
    onChange("latitude", option.latitude ?? "");
    onChange("longitude", option.longitude ?? "");
  };

  // Typing a different name means "this shop isn't in the list": drop the id so
  // the backend registers it as a new (unregistered) shop on submit.
  const handleShopInputChange = (_, value, reason) => {
    onChange("shop", value);
    if (reason === "input" || reason === "clear") {
      onChange("shopId", "");
    }
  };

  // Gets the browser's coordinates, then turns them into a readable address
  const fillCurrentLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError(
        "Location isn't supported in this browser. Please enter it manually.",
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const { latitude, longitude } = coords;

        // Keep the coordinates so they can be stored on the shop/location
        onChange("latitude", latitude);
        onChange("longitude", longitude);

        lookupAddress(
          { lat: latitude, lon: longitude },
          {
            onSuccess: (address) => onChange("location", address),
            onError: () => {
              // Keep the coordinates so the user still gets something usable
              onChange(
                "location",
                `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
              );
              setLocationError(
                "We couldn't find the address, so we filled in your coordinates. You can edit them.",
              );
            },
          },
        );
      },
      (err) => {
        setLocating(false);
        setLocationError(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Please allow it in your browser or enter it manually."
            : "We couldn't get your location. Please enter it manually.",
        );
      },
      GEO_OPTIONS,
    );
  };

  return (
    <>
      <Paper variant="outlined">
        {/* Card header */}
        <Box sx={{ p: 3 }}>
          <Typography variant="h6" fontWeight={700}>
            Shop & purchase location
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Tell the community where you made this purchase.
          </Typography>
        </Box>
        <Divider />

        <Box sx={{ p: 3, display: "grid", gap: 2.5 }}>
          <Typography fontWeight={700} fontSize={17}>
            2&nbsp;&nbsp;Where did you shop?
          </Typography>

          {/* Shop name with suggestions */}
          <Box>
            <Typography variant="body2" fontWeight={700} mb={0.75}>
              Shop name *
            </Typography>
            <Autocomplete
              freeSolo // the user can always keep a name that isn't in the list
              fullWidth
              options={suggestions}
              filterOptions={(options) => options} // the server already filtered
              getOptionLabel={(option) =>
                typeof option === "string" ? option : option.name
              }
              inputValue={shopText}
              onInputChange={handleShopInputChange}
              onChange={handleSelectShop}
              renderOption={(props, option) => {
                const { key, ...rest } = props;
                const place = option.location || option.address;
                return (
                  <li key={option.id ?? key} {...rest}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>
                        {option.name}
                      </Typography>
                      {place && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          display="block"
                          noWrap
                        >
                          {place}
                        </Typography>
                      )}
                    </Box>
                  </li>
                );
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  placeholder="Start typing a shop name"
                  error={!!shopError}
                  helperText={shopHelperText}
                  InputProps={{
                    ...params.InputProps,
                    endAdornment: (
                      <>
                        {searching ? (
                          <CircularProgress size={18} color="inherit" />
                        ) : null}
                        {params.InputProps?.endAdornment}
                      </>
                    ),
                  }}
                />
              )}
            />
          </Box>

          {/* Purchase location — only needed when the shop isn't registered yet */}
          {form.shopId ? (
            <Box
              sx={{
                p: 2.5,
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                bgcolor: alpha(colors.plumSoft, 0.07),
              }}
            >
              <Typography variant="body2" fontWeight={700} mb={0.5}>
                Shop location
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {form.location || "—"}
              </Typography>
              <Typography
                variant="caption"
                color="text.secondary"
                display="block"
                mt={0.5}
              >
                This shop is already registered, so its saved location is used.
              </Typography>
            </Box>
          ) : (
            <Box
              sx={{
                p: 2.5,
                border: 1,
                borderColor: "divider",
                borderRadius: 1,
                bgcolor: alpha(colors.plumSoft, 0.07),
              }}
            >
              <Typography variant="body2" fontWeight={700} mb={1.5}>
                Purchase location *
              </Typography>
              <Box sx={{ display: "flex", gap: 1.5 }}>
                <TextField
                  fullWidth
                  value={form.location}
                  onChange={(e) => onChange("location", e.target.value)}
                  disabled={busy}
                  error={Boolean(locationFieldError)}
                />
                <Button
                  variant="outlined"
                  sx={{ ...softButton, minWidth: 176 }} // fixed width so the label swap doesn't shift the layout
                  onClick={fillCurrentLocation}
                  disabled={busy}
                  startIcon={
                    busy ? <CircularProgress size={16} color="inherit" /> : null
                  }
                >
                  {busy ? "Locating…" : "Use my location"}
                </Button>
              </Box>

              {/* Loading indicator sits directly under the field */}
              {busy && (
                <LinearProgress
                  aria-label={statusText}
                  sx={{ mt: 1.5, height: 3, borderRadius: 1 }}
                />
              )}

              <Typography
                variant="caption"
                display="block"
                mt={1.5}
                role="status"
                color={
                  (locationFieldError || locationError) && !busy
                    ? "error"
                    : "text.secondary"
                }
              >
                {busy
                  ? statusText
                  : locationFieldError ||
                    locationError ||
                    "Your browser may ask for location permission. You can also enter the location manually."}
              </Typography>
            </Box>
          )}
        </Box>
      </Paper>

      {/* Actions */}
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5 }}>
        <Button
          variant="outlined"
          startIcon={<ArrowBackIcon />}
          onClick={onBack}
          sx={{
            height: 44,
            color: "primary.main",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          Back
        </Button>
        <Button
          variant="contained"
          endIcon={<ArrowForwardIcon />}
          onClick={onNext}
          sx={{ height: 44 }}
        >
          Review & submit
        </Button>
      </Box>
    </>
  );
}
