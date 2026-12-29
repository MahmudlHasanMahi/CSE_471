import { Link as RouterLink } from "react-router-dom";
import { Box, IconButton, InputBase, Link, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import { colors } from "../../../theme";
import { useRemoveFromCart } from "../../api/cart.api";
import { useProductPriceRange } from "../../api/product.api";
import { priceLabel } from "../products/format";

export default function CartProductCard({ cartId, product, quantity, onQuantityChange }) {
  const priceRange = useProductPriceRange(product.id);
  const removeFromCart = useRemoveFromCart();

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
          onClick={() => onQuantityChange(quantity - 1)}
          disabled={quantity <= 1}
        >
          <RemoveIcon fontSize="small" />
        </IconButton>
        <InputBase
          value={quantity}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, ""); // keep numbers only
            // allow an empty box while typing
            onQuantityChange(digits === "" ? "" : Number(digits));
          }}
          // leaving the box empty or at 0 goes back to 1
          onBlur={() => !quantity && onQuantityChange(1)}
          slotProps={{
            input: { "aria-label": "Quantity", inputMode: "numeric", maxLength: 3, style: { textAlign: "center" } },
          }}
          sx={{ width: 48, border: 1, borderColor: "divider", borderRadius: "6px", fontWeight: 600 }}
        />
        <IconButton size="small" aria-label="Increase quantity" onClick={() => onQuantityChange(Number(quantity) + 1)}>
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
