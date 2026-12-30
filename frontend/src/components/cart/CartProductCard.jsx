import { useEffect, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, IconButton, InputBase, Link, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import { colors } from "../../../theme";
import { useRemoveFromCart, useUpdateQuantity } from "../../api/cart.api";
import { useProductPriceRange } from "../../api/product.api";
import { priceLabel } from "../products/format";

export default function CartProductCard({ cartId, product }) {
  const priceRange = useProductPriceRange(product.id);
  const removeFromCart = useRemoveFromCart();
  const updateQuantity = useUpdateQuantity();
  const [quantity, setQuantity] = useState(product.quantity);

  // Sync the input whenever the server value updates
  useEffect(() => {
    setQuantity(product.quantity);
  }, [product.quantity]);

  const saveQuantity = (next) => {
    const value = Math.max(1, Number(next) || 1); // empty or 0 goes back to 1
    setQuantity(value);
    if (value !== product.quantity) {
      updateQuantity.mutate(
        { cartId, productId: product.id, quantity: value },
        { onError: () => setQuantity(product.quantity) },
      );
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        p: 2,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: "10px",
      }}
    >
      {/* 1. Image */}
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

      {/* 2. Name and 3. Price. flex: 1 pushes the delete icon to the right */}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Link
          component={RouterLink}
          to={`/community/products/${product.id}`}
          sx={{ fontSize: 16, fontWeight: 600, overflowWrap: "anywhere" }}
        >
          {product.name}
        </Link>
        <Typography sx={{ fontSize: 18, fontWeight: 600 }}>
          {/* source price until (or unless) the range loads */}
          {priceLabel(priceRange.data ?? { price: product.sourcePrice })}
        </Typography>
        {updateQuantity.isError && (
          <Typography color="error" sx={{ fontSize: 12 }}>
            {updateQuantity.error.message}
          </Typography>
        )}
        {removeFromCart.isError && (
          <Typography color="error" sx={{ fontSize: 12 }}>
            {removeFromCart.error.message}
          </Typography>
        )}
      </Box>

      {/* Quantity, at least 1 */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <IconButton
          size="small"
          aria-label="Decrease quantity"
          onClick={() => saveQuantity(quantity - 1)}
          disabled={quantity <= 1 || updateQuantity.isPending}
        >
          <RemoveIcon fontSize="small" />
        </IconButton>
        <InputBase
          value={quantity}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, ""); // keep numbers only
            // allow an empty box while typing
            setQuantity(digits === "" ? "" : Number(digits));
          }}
          // save when leaving the box or pressing Enter
          onBlur={() => saveQuantity(quantity)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          slotProps={{
            input: { "aria-label": "Quantity", inputMode: "numeric", maxLength: 3, style: { textAlign: "center" } },
          }}
          sx={{ width: 48, border: 1, borderColor: "divider", borderRadius: "6px", fontWeight: 600 }}
        />
        <IconButton
          size="small"
          aria-label="Increase quantity"
          onClick={() => saveQuantity(Number(quantity) + 1)}
          disabled={updateQuantity.isPending}
        >
          <AddIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* 4. Remove from cart */}
      <IconButton
        color="error"
        aria-label={`Remove ${product.name} from cart`}
        onClick={() => removeFromCart.mutate({ cartId, productId: product.id })}
        disabled={removeFromCart.isPending}
      >
        <DeleteOutlinedIcon />
      </IconButton>
    </Box>
  );
}
