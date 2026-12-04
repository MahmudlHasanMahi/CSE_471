import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { keyframes } from "@mui/material/styles";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { colors as C } from "../../theme";

const products = [
  { name: "Fresh Apple", price: "৳120/kg", shop: "Green Mart", emoji: "🍎" },
  { name: "Basmati Rice", price: "৳65/kg", shop: "Local Mart", emoji: "🍚" },
  { name: "Milk 1L", price: "৳78", shop: "Daily Needs", emoji: "🥛" },
  { name: "Brown Eggs (12)", price: "৳140", shop: "Green Mart", emoji: "🥚" },
  { name: "Red Onion", price: "৳55/kg", shop: "Local Mart", emoji: "🧅" },
];

const GAP = 16; // px between cards
const VISIBLE = 3; // cards visible at once
const SPEED = 40; // px per second – lower = slower

const scroll = keyframes`
  from { transform: translateX(0); }
  to   { transform: translateX(calc(-1 * var(--loop-distance))); }
`;

export default function PopularCarousel() {
  const reduceMotion = useReducedMotion();
  const viewportRef = useRef(null);
  const [cardWidth, setCardWidth] = useState(240);

  // Size cards so exactly 3 fit in the viewport, and keep that on resize
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () =>
      setCardWidth((el.clientWidth - GAP * (VISIBLE - 1)) / VISIBLE);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // One full set of cards = one seamless loop
  const loopDistance = products.length * (cardWidth + GAP);
  const duration = loopDistance / SPEED;

  // Duplicate the list so the track never shows an empty gap
  const items = [...products, ...products];

  return (
    <Box>
      <Box
        sx={{
          p: 2.5,
          borderRadius: "24px",
          color: "#fff",
          background: `linear-gradient(120deg, ${C.plum} 0%, #8E5A7F 60%, #B88A98 100%)`,
        }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: "center", justifyContent: "space-between", mb: 2 }}
        >
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <StorefrontOutlined sx={{ fontSize: 36 }} />
            <Box>
              <Typography
                sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.3 }}
              >
                Popular near you
              </Typography>
              <Typography sx={{ fontSize: 14, opacity: 0.9 }}>
                Great prices from local shops
              </Typography>
            </Box>
          </Stack>
        </Stack>

        {/* Viewport: clips the moving track, with soft faded edges */}
        <Box
          ref={viewportRef}
          sx={{
            overflowX: reduceMotion ? "auto" : "hidden",
            // vertical padding so hover lift + shadow aren't clipped
            pt: 1,
            pb: 2,
            mb: -1,
            WebkitMaskImage: reduceMotion
              ? "none"
              : "linear-gradient(90deg, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%)",
            maskImage: reduceMotion
              ? "none"
              : "linear-gradient(90deg, transparent 0, #000 24px, #000 calc(100% - 24px), transparent 100%)",
          }}
        >
          <Box
            sx={{
              display: "flex",
              gap: `${GAP}px`,
              width: "max-content",
              "--loop-distance": `${loopDistance}px`,
              animation: reduceMotion
                ? "none"
                : `${scroll} ${duration}s linear infinite`,
              willChange: "transform",
            }}
          >
            {items.map((p, i) => (
              <Paper
                key={`${p.name}-${i}`}
                // second copy is only there for the seamless loop
                aria-hidden={i >= products.length ? true : undefined}
                component={motion.div}
                elevation={0}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
                sx={{
                  width: cardWidth,
                  flexShrink: 0,
                  p: 2,
                  borderRadius: "14px",
                  position: "relative",
                  color: "text.primary",
                  transformOrigin: "center",
                  transition: "box-shadow .2s ease",
                  "&:hover": {
                    boxShadow: "0 10px 24px rgba(35, 12, 29, .14)",
                  },
                }}
              >
                <IconButton
                  aria-label={`Save ${p.name}`}
                  tabIndex={i >= products.length ? -1 : 0}
                  size="small"
                  sx={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    color: "text.secondary",
                  }}
                >
                  <FavoriteBorder fontSize="small" />
                </IconButton>
                <Box
                  component={motion.div}
                  transition={{ type: "spring", stiffness: 300, damping: 16 }}
                  sx={{
                    cursor:"default",
                    height: 72,
                    display: "grid",
                    placeItems: "center",
                    fontSize: 54,
                    lineHeight: 1,
                  }}
                >
                  {p.emoji}
                </Box>
                <Typography
                  noWrap
                  sx={{ mt: 1, fontSize: 14, color: "text.secondary" }}
                >
                  {p.name}
                </Typography>
                <Typography sx={{ fontWeight: 800, fontSize: 20 }}>
                  {p.price}
                </Typography>
                <Chip
                  size="small"
                  icon={<StorefrontOutlined />}
                  label={p.shop}
                  sx={{
                    mt: 0.75,
                    maxWidth: "100%",
                    bgcolor: C.blush,
                    color: "primary.main",
                    fontSize: 12,
                    "& .MuiChip-icon": { color: "primary.main" },
                  }}
                />
              </Paper>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
