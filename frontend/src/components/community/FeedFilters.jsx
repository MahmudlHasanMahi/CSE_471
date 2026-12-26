import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { ProductPicker, ShopPicker } from "./EntityPickers";
import { primaryButtonSx } from "./helpers";

const Field = ({ label, children }) => (
  <Box sx={{ display: "flex", flexDirection: "column", gap: "8px", flex: { xs: "1 1 180px", lg: "none" } }}>
    <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{label}</Typography>
    {children}
  </Box>
);

// Choices only take effect on Apply. The parent remounts this (via `key`)
// when the applied filters change, so the draft starts from them.
export default function FeedFilters({ product, shop, onApply }) {
  const [draftProduct, setProduct] = useState(product);
  const [draftShop, setShop] = useState(shop);

  return (
    <Box
      component="form"
      aria-label="Filter discussions"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(draftProduct, draftShop);
      }}
      sx={{
        display: "flex",
        flexDirection: { xs: "row", lg: "column" },
        flexWrap: { xs: "wrap", lg: "nowrap" },
        alignItems: { xs: "flex-end", lg: "stretch" },
        gap: { xs: "16px", lg: "24px" },
        py: "12px",
      }}
    >
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, width: { xs: "100%", lg: "auto" } }}>
        Filter discussions
      </Typography>
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "row", lg: "column" },
          flexWrap: { xs: "wrap", lg: "nowrap" },
          flex: { xs: 1, lg: "none" },
          gap: { xs: "16px", lg: "24px" },
        }}
      >
        <Field label="Product">
          <ProductPicker placeholder="Any" value={draftProduct} onChange={setProduct} />
        </Field>
        <Field label="Shop">
          <ShopPicker placeholder="Any" value={draftShop} onChange={setShop} />
        </Field>
      </Box>
      <Box sx={{ display: "flex", gap: "8px" }}>
        <Button type="submit" variant="contained" color="secondary" sx={{ ...primaryButtonSx, flex: 1, height: 42 }}>
          Apply
        </Button>
        <Button
          variant="contained"
          onClick={() => {
            setProduct(null);
            setShop(null);
            onApply(null, null);
          }}
          sx={{ ...primaryButtonSx, flex: 1, height: 42 }}
        >
          Reset
        </Button>
      </Box>
    </Box>
  );
}
