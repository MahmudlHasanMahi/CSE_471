import { Box, Stack, Typography } from "@mui/material";
import ShoppingBasketOutlined from "@mui/icons-material/ShoppingBasketOutlined";

export default function Brand() {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
      <Box
        sx={{
          width: 48,
          height: 48,
          borderRadius: "12px",
          bgcolor: "secondary.main",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}
      >
        <ShoppingBasketOutlined color="primary" />
      </Box>
      <Box>
        <Typography sx={{ fontSize: 24, fontWeight: 800, lineHeight: 1.1 }}>
          Bazaar &amp; Shop
        </Typography>
        <Typography
          sx={{ fontSize: 11, fontWeight: 700, letterSpacing: 2, mt: 0.5 }}
        >
          PRICE TRACKER
        </Typography>
      </Box>
    </Stack>
  );
}
