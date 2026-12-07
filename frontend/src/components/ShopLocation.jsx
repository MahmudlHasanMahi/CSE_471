import { useState } from "react";
import {
  Box,
  Button,
  Divider,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { colors } from "../../theme";

// Light outlined button used next to the inputs
const softButton = {
  height: 52,
  px: 3,
  whiteSpace: "nowrap",
  color: "primary.main",
  borderColor: colors.border,
  bgcolor: "background.paper",
};

export default function ShopLocationStep({
  form,
  onChange,
  onBack,
  onNext,
  shopError,
}) {
  const [locationError, setLocationError] = useState("");

  // Fills the location with the browser's coordinates (no address lookup)
  const fillCurrentLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError(
        "Location isn't supported in this browser. Please enter it manually.",
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        onChange(
          "location",
          `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`,
        ),
      () =>
        setLocationError(
          "We couldn't get your location. Please enter it manually.",
        ),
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

          {/* Shop name + Find shop */}
          <Box>
            <Typography variant="body2" fontWeight={700} mb={0.75}>
              Shop name *
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <TextField
                fullWidth
                value={form.shop}
                onChange={(e) => onChange("shop", e.target.value)}
                error={!!shopError}
                helperText={shopError || ""}
              />
              <Button variant="outlined" sx={softButton}>
                Find shop
              </Button>
            </Box>
          </Box>

          {/* Purchase location */}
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
              Purchase location
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <TextField
                fullWidth
                value={form.location}
                onChange={(e) => onChange("location", e.target.value)}
              />
              <Button
                variant="outlined"
                sx={softButton}
                onClick={fillCurrentLocation}
              >
                Use my location
              </Button>
            </Box>
            <Typography
              variant="caption"
              display="block"
              mt={1.5}
              color={locationError ? "error" : "text.secondary"}
            >
              {locationError ||
                "Your browser may ask for location permission. You can also enter the location manually."}
            </Typography>
          </Box>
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