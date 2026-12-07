import { Box, Avatar, Button, Typography, Link } from "@mui/material";
import { NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";

// Community section routes are nested under /community (see src/routes/communityRoutes.jsx)
const NAV_ITEMS = [
  { label: "Community", to: "/community" },
  { label: "Products", to: "/community/products" },
  { label: "Price Trends", to: "/community/price-trends" },
  { label: "Make Post", to: "/community/make-post" },
  { label: "Shops & Bazaars", to: "/community/shops-bazaars" },
  { label: "My Purchases", to: "/community/my-purchases" },
];

// `to` counts as active on exact match; section roots only match exactly,
// children match the section root path itself plus anything nested below it
const isActive = (pathname, to) => {
  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  const cleanTo = to.replace(/\/+$/, "") || "/";
  if (cleanPath === cleanTo) return true;
  if (cleanTo === "/community") return false; // don't mark Community active for children
  return cleanPath.startsWith(`${cleanTo}/`);
};
const Header = () => (
  <Box
    sx={{
      bgcolor: "background.paper",
      borderBottom: 1,
      borderColor: "divider",
    }}
  >
    <Box
      sx={{
        px: 5,
        py: 2,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 1,
            bgcolor: "secondary.main",
            display: "grid",
            placeItems: "center",
            fontSize: 22,
          }}
        >
          🛒
        </Box>
        <Box>
          <Typography
            sx={{
              fontWeight: 800,
              fontSize: "22px",
              lineHeight: 1.2,
            }}
          >
            Bazaar & Shop
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 600, letterSpacing: "1.2px" }}
          >
            CUSTOMER CENTER
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Button
          variant="contained"
          sx={{ height: 46, px: 2.5, borderRadius: 1 }}
          startIcon={
            <Avatar
              sx={{
                width: 30,
                height: 30,
                bgcolor: "secondary.main",
                color: "primary.main",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              K
            </Avatar>
          }
        >
          Karim Uddin
        </Button>
      </Box>
    </Box>
  </Box>
);

const NavigationBar = () => {
  const { pathname } = useLocation();

  return (
    <>
      <Header />
      <Box
        component="nav"
        sx={{
          bgcolor: "background.paper",
          borderBottom: 1,
          borderColor: "divider",
          px: 5,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          position: "sticky",
          top: "0px",
        }}
      >
        <Box sx={{ display: "flex" }}>
          {NAV_ITEMS.map(({ label, to }) => {
            const active = isActive(pathname, to);
            return (
              <Link
                key={to}
                component={NavLink}
                to={to}
                sx={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  height: 56,
                  px: 2,
                  fontSize: 15,
                  fontWeight: 600,
                  color: active ? "primary.main" : "text.secondary",
                  transition: "color 0.2s",
                  "&:hover": { color: "primary.main" },
                }}
              >
                {label}

                {/* Shared layoutId makes this one element slide between tabs */}
                {active && (
                  <Box
                    component={motion.div}
                    layoutId="nav-underline"
                    transition={{ type: "spring", stiffness: 500, damping: 35 }}
                    sx={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      bottom: 0,
                      height: 3,
                      bgcolor: "secondary.main",
                      borderRadius: "3px 3px 0 0",
                    }}
                  />
                )}
              </Link>
            );
          })}
        </Box>

        <Button
          component={NavLink}
          to="/seller"
          color="inherit"
          sx={{ color: "text.secondary" }}
          startIcon={<StorefrontOutlinedIcon />}
          endIcon={<ArrowForwardIcon />}
        >
          For sellers
        </Button>
      </Box>
    </>
  );
};

export default NavigationBar;
