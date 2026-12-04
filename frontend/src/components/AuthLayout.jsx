import { motion, useReducedMotion } from "framer-motion";
import {
  Box,
  Chip,
  CssBaseline,
  Divider,
  Link,
  Stack,
  ThemeProvider,
  Typography,
} from "@mui/material";
import ArrowBack from "@mui/icons-material/ArrowBack";
import BalanceOutlined from "@mui/icons-material/BalanceOutlined";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import RocketLaunchOutlined from "@mui/icons-material/RocketLaunchOutlined";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import theme, { colors as C } from "../../theme";
import Brand from "./Brand";
import Page from "./Page";
import PopularCarousel from "./PopularCarousel";
import ShoppingBags from "./ShoppingBags";

const features = [
  { icon: <BalanceOutlined />, label: "Compare Prices" },
  { icon: <StorefrontOutlined />, label: "Find Local Shops" },
  { icon: <FavoriteBorder />, label: "Save Favourites" },
];

export default function AuthLayout({ chip, title, subtitle, children }) {
  const reduceMotion = useReducedMotion();

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        sx={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          overflow: "hidden",
          bgcolor: "background.default",
        }}
      >
        {/* soft blush circle behind the card */}
        <Box
          component={motion.div}
          aria-hidden
          animate={reduceMotion ? undefined : { x: [0, 10, 0], y: [0, -8, 0] }}
          transition={
            reduceMotion
              ? undefined
              : { duration: 18, repeat: Infinity, ease: "easeInOut" }
          }
          sx={{
            position: "absolute",
            top: "10%",
            right: "-14%",
            width: "64vw",
            height: "64vw",
            borderRadius: "50%",
            background:
              "radial-gradient(circle at 55% 35%, #F6E4EA 0%, rgba(253,249,246,0) 70%)",
            pointerEvents: "none",
          }}
        />

        <Page
          component="header"
          sx={{
            py: 4,
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Brand />
          <Stack
            direction="row"
            spacing={3}
            sx={{ alignItems: "center", fontWeight: 500, fontSize: 15 }}
          >
            <Link
              href="#"
              color="inherit"
              sx={{
                display: { xs: "none", sm: "inline-flex" },
                alignItems: "center",
                gap: 1,
              }}
            >
              <ArrowBack sx={{ fontSize: 18 }} /> Back to products
            </Link>
            <Stack direction="row" sx={{ alignItems: "center" }}>
              EN <KeyboardArrowDown fontSize="small" />
            </Stack>
          </Stack>
        </Page>

        <Page
          component="main"
          sx={{
            flex: 1,
            py: 4,
            position: "relative",
            display: "grid",
            columnGap: { md: 8, lg: 10 },
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              md: "minmax(0, 1.4fr) minmax(0, 1fr)",
            },
            alignItems: "center",
          }}
        >
          {/* Left: marketing panel */}
          <Stack
            component={motion.div}
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.55, ease: "easeOut" }}
            spacing={3}
            sx={{ display: { xs: "none", md: "flex" }, minWidth: 0 }}
          >
            <Box>
              <Chip
                label={chip}
                sx={{
                  bgcolor: "secondary.main",
                  color: "primary.main",
                  fontSize: 12,
                  letterSpacing: 1.2,
                  borderRadius: "8px",
                  height: 30,
                }}
              />
              <Typography
                component="h1"
                sx={{
                  mt: 2,
                  fontSize: { md: 48, lg: 58 },
                  fontWeight: 800,
                  lineHeight: 1.1,
                  letterSpacing: -1,
                }}
              >
                {title}
              </Typography>
              <Typography
                sx={{
                  mt: 2,
                  maxWidth: 560,
                  color: "text.secondary",
                  fontSize: 18,
                  lineHeight: 1.5,
                }}
              >
                {subtitle}
              </Typography>
            </Box>

            <Stack
              direction="row"
              sx={{ alignItems: "flex-end", justifyContent: "space-between" }}
            >
              <Stack
                direction="row"
                divider={<Divider orientation="vertical" flexItem />}
                spacing={2}
              >
                {features.map((f) => (
                  <Stack
                    key={f.label}
                    spacing={1}
                    sx={{ alignItems: "center", width: 104 }}
                  >
                    <Box
                      component={motion.div}
                      whileHover={{ y: -4, scale: 1.06 }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 18,
                      }}
                      sx={{
                        width: 56,
                        height: 56,
                        borderRadius: "50%",
                        bgcolor: C.blush,
                        color: "primary.main",
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      {f.icon}
                    </Box>
                    <Typography
                      sx={{
                        fontSize: 15,
                        color: "text.secondary",
                        textAlign: "center",
                        lineHeight: 1.3,
                      }}
                    >
                      {f.label}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
              <Box sx={{ display: { md: "none", lg: "block" }, mr: 1, mb: -1 }}>
                <ShoppingBags />
              </Box>
            </Stack>

            <PopularCarousel />

            <Stack
              direction="row"
              spacing={2}
              sx={{
                alignItems: "center",
                p: 2,
                borderRadius: "14px",
                bgcolor: C.blush,
              }}
            >
              <RocketLaunchOutlined sx={{ fontSize: 34 }} />
              <Box>
                <Typography sx={{ fontWeight: 700, fontSize: 15 }}>
                  Shop with a little local knowledge.
                </Typography>
                <Typography sx={{ fontSize: 14 }}>
                  Compare prices. Discover shops. Help your community.
                </Typography>
              </Box>
            </Stack>
          </Stack>

          <Box
            sx={{
              width: "100%",
              maxWidth: 520,
              justifySelf: { xs: "center", md: "end" },
            }}
          >
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: reduceMotion ? 0 : 0.55,
                ease: "easeOut",
              }}
              style={{ width: "100%" }}
            >
              {children}
            </motion.div>
          </Box>
        </Page>

        <Page
          component="footer"
          sx={{
            py: 4,
            position: "relative",
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            gap: 1,
            justifyContent: "space-between",
            fontSize: 14,
          }}
        >
          <span>© 2026 Bazaar &amp; Shop</span>
          <Stack direction="row" spacing={4}>
            {["Privacy policy", "Terms of use", "Help"].map((t) => (
              <Link key={t} href="#" color="inherit">
                {t}
              </Link>
            ))}
          </Stack>
        </Page>
      </Box>
    </ThemeProvider>
  );
}
