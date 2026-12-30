import { Box, Button, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
import { colors } from "../../../theme";
import { designColors, priceLabel } from "./format";
import { useState } from "react";
import AddToCart from "./AddToCart";
import { useProductPriceRange } from "../../api/product.api";

export default function ProductCard({ product }) {
  const { name, imageUrl, unit, category, shopCount, inStock } = product;
  const [isCartOpen, setIsCartOpen] = useState(false);
  const priceRange = useProductPriceRange(product.id);

  return (
    <Box
      component="article"
      sx={{
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: "10px",
      }}
    >
      {imageUrl ? (
        <Box
          component="img"
          src={imageUrl}
          alt={name}
          loading="lazy"
          sx={{
            display: "block",
            width: "100%",
            height: 150,
            objectFit: "cover",
          }}
        />
      ) : (
        <Box
          sx={{
            height: 150,
            display: "grid",
            placeItems: "center",
            bgcolor: colors.blush,
            color: "text.secondary",
          }}
        >
          <ImageOutlinedIcon />
        </Box>
      )}

      <Box
        sx={{ display: "flex", flexDirection: "column", flex: 1, p: "15px" }}
      >
        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              component="h3"
              title={name}
              sx={{
                cursor: "pointer",
                fontSize: 16,
                fontWeight: 600,
                lineHeight: "22px",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              <Link component={RouterLink} to={`/community/products/${product.id}`}>
                {name}
              </Link>
            </Typography>
            <Typography
              sx={{
                mt: "6px",
                fontSize: 11,
                lineHeight: "15px",
                color: "text.secondary",
              }}
            >
              {[category?.name, unit].filter(Boolean).join(" · ")}
            </Typography>
          </Box>

          {inStock != null && (
            <Box
              component="span"
              sx={{
                alignSelf: "flex-start",
                flexShrink: 0,
                px: "12px",
                py: "7px",
                borderRadius: "20px",
                fontSize: 12,
                fontWeight: 500,
                lineHeight: "17px",
                bgcolor: inStock ? designColors.inStockBg : designColors.outBg,
                color: inStock
                  ? designColors.inStockText
                  : designColors.outText,
              }}
            >
              {inStock ? "In stock nearby" : "Out of Stock"}
            </Box>
          )}
        </Box>

        <Box sx={{ mt: "auto" }}>
          <Typography
            sx={{
              mt: "10px",
              fontSize: 23,
              fontWeight: 600,
              lineHeight: "32px",
            }}
          >
            {priceLabel(priceRange.data ?? product)}
          </Typography>
          <Typography
            sx={{
              mt: "5px",
              fontSize: 11,
              lineHeight: "15px",
              color: "text.secondary",
            }}
          >
            {shopCount != null
              ? `Lowest to highest · ${shopCount} shops`
              : "Listed price"}
          </Typography>
          <Button
            fullWidth
            endIcon={<ArrowForwardIcon />}
            onClick={() => setIsCartOpen(true)}
            sx={{
              mt: "19px",
              height: 36,
              px: "12px",
              justifyContent: "space-between",
              borderRadius: "6px",
              bgcolor: designColors.buttonTint,
              fontSize: 12,
              "&:hover": { bgcolor: colors.blush },
              "& .MuiButton-endIcon > *:nth-of-type(1)": { fontSize: 16 },
            }}
          >
            Add to Cart
          </Button>
        </Box>
      </Box>
      {isCartOpen && (
        <AddToCart product={product} onClose={() => setIsCartOpen(false)} />
      )}
    </Box>
  );
}
