import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, IconButton, InputBase, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import { colors } from "../../../theme";
import { useDeleteCart, useRenameCart } from "../../api/cart.api";
import { priceLabel } from "../products/format";
import { useProductPriceRange } from "../../api/product.api";

const PREVIEW_COUNT = 3; // how many products the card shows

function PreviewRow({ product }) {
  const priceRange = useProductPriceRange(product.id);

  return (
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: "6px" }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: 14, fontWeight: 600 }}>
          {product.name}
        </Typography>
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
          {[product.brand, product.unit].filter(Boolean).join(" · ")}
        </Typography>
      </Box>
      <Typography sx={{ fontSize: 14 }}>
        {priceLabel(priceRange.data ?? { price: product.sourcePrice })}
      </Typography>
    </Box>
  );
}

export default function CartCard({ cart }) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(cart.name);
  const renameCart = useRenameCart();
  const deleteCart = useDeleteCart();

  // The first product's picture stands for the whole cart
  const imageUrl = cart.products[0]?.imageUrl;

  const startEditing = () => {
    setName(cart.name);
    setIsEditing(true);
  };

  const saveName = (event) => {
    event.preventDefault(); // stops the form from reloading the page

    // Nothing to save
    if (!name.trim() || name === cart.name) {
      setIsEditing(false);
      return;
    }

    renameCart.mutate(
      { cartId: cart.id, name },
      { onSuccess: () => setIsEditing(false) },
    );
  };

  const previewProducts = cart.products.slice(0, PREVIEW_COUNT);
  const hiddenCount = cart.products.length - previewProducts.length;

  const handleDelete = () => {
    // Deleting can't be undone, so ask first
    if (window.confirm(`Delete "${cart.name}"?`)) {
      deleteCart.mutate(cart.id);
    }
  };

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
      {/* Top row */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        {/* 1. Image */}
        {imageUrl ? (
          <Box
            component="img"
            src={imageUrl}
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

        {/* 2. Name and rename button. flex: 1 pushes "View Cart" to the right */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {isEditing ? (
            <Box component="form" onSubmit={saveName} sx={{ display: "flex", gap: 1 }}>
              <InputBase
                autoFocus
                fullWidth
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setIsEditing(false)}
                slotProps={{ input: { "aria-label": "Cart name" } }}
                sx={{ fontSize: 18, fontWeight: 600, borderBottom: 2, borderColor: "primary.main" }}
              />
              <IconButton type="submit" aria-label="Save name" disabled={renameCart.isPending}>
                <CheckIcon fontSize="small" />
              </IconButton>
            </Box>
          ) : (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography noWrap sx={{ fontSize: 18, fontWeight: 600 }}>
                {cart.name}
              </Typography>
              <IconButton size="small" aria-label="Rename cart" onClick={startEditing}>
                <EditOutlinedIcon fontSize="small" />
              </IconButton>
            </Box>
          )}

          {renameCart.isError && (
            <Typography color="error" sx={{ fontSize: 12 }}>
              {renameCart.error.message}
            </Typography>
          )}
          {deleteCart.isError && (
            <Typography color="error" sx={{ fontSize: 12 }}>
              {deleteCart.error.message}
            </Typography>
          )}
        </Box>

        {/* 3. View Cart */}
        <Button
          variant="contained"
          component={RouterLink}
          to={`/community/carts/${cart.id}`}
        >
          View Cart
        </Button>

        {/* 4. Delete */}
        <IconButton
          color="error"
          aria-label="Delete cart"
          onClick={handleDelete}
          disabled={deleteCart.isPending}
        >
          <DeleteOutlinedIcon />
        </IconButton>
      </Box>

      {/* Product preview, stacked vertically */}
      <Box sx={{ mt: 2, pt: 1, borderTop: 1, borderColor: "divider" }}>
        {previewProducts.map((product) => (
          <PreviewRow key={product.id} product={product} /> // key to tell list items apart
        ))}

        {cart.products.length === 0 && (
          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>No products yet.</Typography>
        )}
        {hiddenCount > 0 && (
          <Typography sx={{ fontSize: 12, color: "text.secondary" }}>+{hiddenCount} more</Typography>
        )}
      </Box>
    </Box>
  );
}
