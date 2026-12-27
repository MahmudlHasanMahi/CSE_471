import { Box, Button, ButtonBase, Link, Typography } from "@mui/material";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import { motion } from "framer-motion";
import { Link as RouterLink, Outlet, useLocation } from "react-router-dom";
import { useProfile } from "../../api/user.api";
import { Profile } from "../../components/Profile";

const NAV_TABS = [
  { label: "Inventory & Pricing", to: "/seller", exact: true },
  { label: "My Stores", to: "/seller/my-stores" },
];

const cleanPath = (pathname) => pathname.replace(/\/+$/, "") || "/";

const isTabActive = (pathname, tab) => {
  const path = cleanPath(pathname);
  if (tab.exact) return path === "/seller" || path === "/seller/inventory-pricing";
  return path === tab.to || path.startsWith(`${tab.to}/`);
};

export default function Seller() {
  const { pathname } = useLocation();
  const { data: profile } = useProfile();

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Box
        component="header"
        sx={{
          bgcolor: "background.paper",
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Box
          sx={{
            px: { xs: 2, md: 5 },
            py: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: { xs: 1.5, md: 3 },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: { xs: 2, md: 5 }, minWidth: 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexShrink: 0 }}>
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
                  Bazaar &amp; Shop
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 600, letterSpacing: "1.2px" }}
                >
                  SELLER CENTER
                </Typography>
              </Box>
            </Box>

            <ButtonBase
              sx={{
                display: { xs: "none", sm: "flex" },
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
                minWidth: 210,
                height: 46,
                px: 1.75,
                border: 1,
                borderColor: "divider",
                borderRadius: "8px",
                bgcolor: "background.default",
                fontFamily: "inherit",
                textAlign: "left",
                transition: "border-color 0.2s",
                "&:hover": { borderColor: "primary.main" },
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  sx={{
                    display: "block",
                    fontSize: 9.5,
                    fontWeight: 600,
                    lineHeight: 1.2,
                    letterSpacing: "0.08em",
                    color: "text.secondary",
                  }}
                >
                  MANAGING SHOP
                </Typography>
                <Typography
                  noWrap
                  sx={{
                    display: "block",
                    mt: "1px",
                    fontSize: 13,
                    fontWeight: 600,
                    lineHeight: 1.3,
                  }}
                >
                  Karim General Store
                </Typography>
              </Box>
              <KeyboardArrowDownRoundedIcon
                sx={{ ml: "auto", fontSize: 20, color: "text.secondary" }}
              />
            </ButtonBase>
          </Box>

          <Box sx={{ flexShrink: 0 }}>
            <Profile />
          </Box>
        </Box>
      </Box>

      <Box
        component="nav"
        aria-label="Seller navigation"
        sx={{
          bgcolor: "background.paper",
          borderBottom: 1,
          borderColor: "divider",
          px: { xs: 2, md: 5 },
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          overflowX: "auto",
          position: "sticky",
          zIndex: 99,
          top: "0px",
        }}
      >
        <Box sx={{ display: "flex", flexShrink: 0 }}>
          {NAV_TABS.map((tab) => {
            const active = isTabActive(pathname, tab);
            return (
              <Link
                key={tab.to}
                component={RouterLink}
                to={tab.to}
                aria-current={active ? "page" : undefined}
                sx={{
                  position: "relative",
                  display: "flex",
                  alignItems: "center",
                  height: 56,
                  px: 2,
                  fontSize: 15,
                  fontWeight: 600,
                  whiteSpace: "nowrap",
                  color: active ? "primary.main" : "text.secondary",
                  transition: "color 0.2s",
                  "&:hover": { color: "primary.main" },
                }}
              >
                {tab.label}

                {active && (
                  <Box
                    component={motion.div}
                    layoutId="seller-nav-underline"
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

        <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexShrink: 0 }}>
          {profile?.role === "admin" && (
            <Button
              component="a"
              href="/home/catalog"
              color="inherit"
              startIcon={<AdminPanelSettingsIcon />}
              sx={{ color: "text.secondary", whiteSpace: "nowrap", "&:hover": { color: "primary.main" } }}
            >
              Manage catalog
            </Button>
          )}
          <Button
            component={RouterLink}
            to="/seller/register-store"
            color="inherit"
            startIcon={<AddRoundedIcon />}
            sx={{
              color: "text.secondary",
              whiteSpace: "nowrap",
              "&:hover": { color: "primary.main" },
            }}
          >
            Register New Store
          </Button>
        </Box>
      </Box>

      <Outlet />
    </Box>
  );
}
