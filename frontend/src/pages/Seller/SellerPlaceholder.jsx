import { Box, Typography } from "@mui/material";

export default function SellerPlaceholder({ title, description }) {
  return (
    <Box
      component="main"
      sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, md: "40px" }, py: "32px" }}
    >
      <Typography component="h1" sx={{ fontSize: { xs: 27, md: 34 }, fontWeight: 700 }}>
        {title}
      </Typography>
      <Typography sx={{ mt: 0.75, fontSize: 13.5, color: "text.secondary" }}>
        {description}
      </Typography>
      <Box
        sx={{
          mt: 3,
          p: "20px",
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          borderRadius: "10px",
          textAlign: "center",
        }}
      >
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
          This section is coming soon.
        </Typography>
      </Box>
    </Box>
  );
}
