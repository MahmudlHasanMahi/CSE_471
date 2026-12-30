import { useEffect, useState } from "react";
import {
  Box,
  Button,
  ButtonBase,
  ClickAwayListener,
  IconButton,
  InputBase,
  Paper,
  Typography,
  Link,
} from "@mui/material";
import {
  NavLink,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { motion } from "framer-motion";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import { useGetProducts } from "../api/product.api";
import { useProfile } from "../api/user.api";
import { sectionRoot } from "../utils";
import { Profile } from "./Profile";
import { colors } from "../../theme";

// Community/seller section routes are nested under /community or /seller
// (see src/routes/communityRoutes.jsx and src/routes/sellerRoutes.jsx)
const NAV_ITEMS = [
  { label: "Community", path: "" },
  { label: "Products", path: "products" },
  { label: "Availability", path: "availability" },
  { label: "Unit Prices", path: "unit-prices" },
  { label: "Route Planner", path: "route-planner" },
  { label: "Price Trends", path: "price-trends" },
  { label: "Make Post", path: "make-post", communityOnly: true },
  { label: "Shops & Bazaars", path: "shops-bazaars" },
  { label: "My Purchases", path: "my-purchases" },
];

const isActive = (pathname, to, root) => {
  const cleanPath = pathname.replace(/\/+$/, "") || "/";
  const cleanTo = to.replace(/\/+$/, "") || "/";
  if (cleanPath === cleanTo) return true;
  // Community stays active on its own sub-pages, but not on the other tabs
  if (cleanTo === root) {
    const rest = cleanPath.startsWith(root)
      ? cleanPath.slice(root.length)
      : "";
    return /^\/(posts|profile)(\/|$)/.test(rest);
  }
  return cleanPath.startsWith(`${cleanTo}/`);
};

// Suggestions come from POST /products/search-by-tag. Picking one only fills the box;
// submitting runs the search on the Products page (?search=...).
function SearchBox({ urlSearch, onSearch }) {
  const [text, setText] = useState(urlSearch);
  const [debounced, setDebounced] = useState(urlSearch);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  // An empty query keeps the request disabled, so nothing is fetched while closed.
  const { data, isError } = useGetProducts(open ? debounced : "");
  const results = data?.results ?? [];

  const clear = () => {
    setText("");
    setDebounced("");
    if (urlSearch) onSearch("");
  };

  const select = (item) => {
    setText(item.label);
    setOpen(false);
  };

  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Box sx={{ position: "relative", flex: 1, minWidth: 0, mx: 5 }}>
        <Box
          component="form"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            onSearch(text);
          }}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            height: 40,
            pl: "14px",
            pr: "4px",
            bgcolor: "background.default",
            border: 1,
            borderColor: open ? "primary.main" : "divider",
            borderRadius: "8px",
          }}
        >
          <SearchIcon sx={{ fontSize: 19, color: "text.secondary" }} />
          <InputBase
            value={text}
            placeholder="Search rice, eggs, oil..."
            onChange={(e) => {
              setText(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            slotProps={{ input: { "aria-label": "Search products" } }}
            sx={{ flex: 1, fontSize: 13 }}
          />
          {text && (
            <IconButton size="small" aria-label="Clear search" onClick={clear}>
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          )}
          <IconButton
            type="submit"
            aria-label="Search"
            sx={{
              width: 32,
              height: 32,
              borderRadius: "6px",
              bgcolor: "secondary.main",
              "&:hover": { bgcolor: "secondary.dark" },
            }}
          >
            <ArrowForwardIcon sx={{ fontSize: 18 }} />
          </IconButton>
        </Box>

        {open && debounced && (data || isError) && (
          <Paper
            elevation={6}
            sx={{
              position: "absolute",
              top: 46,
              left: 0,
              right: 0,
              zIndex: 100,
              overflow: "hidden",
            }}
          >
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                px: 2,
                py: 1.5,
                fontSize: 12,
                color: "text.secondary",
              }}
            >
              <span>
                {isError
                  ? "Search is unavailable right now"
                  : `Products matching “${debounced}”`}
              </span>
              {data && <span>{results.length} results</span>}
            </Box>
            {results.map((item) => (
              <ButtonBase
                key={item.id}
                onClick={() => select(item)}
                sx={{
                  display: "flex",
                  width: "100%",
                  justifyContent: "flex-start",
                  px: 2,
                  py: 1.5,
                  textAlign: "left",
                  fontFamily: "inherit",
                  borderTop: 1,
                  borderColor: "divider",
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                  {item.label}
                </Typography>
              </ButtonBase>
            ))}
          </Paper>
        )}
      </Box>
    </ClickAwayListener>
  );
}

const Header = ({ urlSearch, onSearch, root }) => (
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
      <SearchBox key={urlSearch} urlSearch={urlSearch} onSearch={onSearch} />
      <IconButton
        component={NavLink}
        to={`${root}/cart`}
        aria-label="Cart"
        sx={{
          mr: 2,
          width: 40,
          height: 40,
          borderRadius: "8px",
          color: "primary.contrastText",
          bgcolor: "primary.main",
          "&:hover": { bgcolor: "primary.dark" },
        }}
      >
        <ShoppingCartIcon sx={{ fontSize: 20 }} />
      </IconButton>
      <Box
        component={NavLink}
        to={`${root}/profile`}
        aria-label="Profile"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          textDecoration: "none",
          color: "inherit",
          borderRadius: "999px",
        }}
      >
        <Profile />
      </Box>
    </Box>
  </Box>
);

const NavigationBar = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: profile } = useProfile();

  const root = sectionRoot(pathname);
  const productsPath = `${root}/products`;
  const navItems = NAV_ITEMS.filter(
    (item) => !(root === "/seller" && item.communityOnly),
  ).map(({ label, path }) => ({
    label,
    to: path ? `${root}/${path}` : root,
  }));

  // The box mirrors the ?search= filter, which only exists on the Products page.
  const onProducts = pathname.replace(/\/+$/, "") === productsPath;
  const urlSearch = onProducts ? (searchParams.get("search") ?? "") : "";

  const search = (value) => {
    const query = value.trim();
    if (onProducts) {
      // keep the other filters, only change the search and go back to page 1
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.delete("page");
        if (query) next.set("search", query);
        else next.delete("search");
        return next;
      });
    } else if (query) {
      navigate({
        pathname: productsPath,
        search: `?${new URLSearchParams({ search: query })}`,
      });
    }
  };

  return (
    <>
      <Header urlSearch={urlSearch} onSearch={search} root={root} />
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
          zIndex: 99,
          top: "0px",
        }}
      >
        <Box sx={{ display: "flex" }}>
          {navItems.map(({ label, to }) => {
            const active = isActive(pathname, to, root);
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

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {profile?.role === "admin" && (
            <Button
              component="a"
              href="/home/catalog"
              color="inherit"
              startIcon={<AdminPanelSettingsIcon />}
              sx={{ color: "text.secondary", whiteSpace: "nowrap" }}
            >
              Manage catalog
            </Button>
          )}
          <Button
            component="a"
            href="/seller"
            color="inherit"
            sx={{ color: "text.secondary" }}
            startIcon={<StorefrontOutlinedIcon />}
            endIcon={<ArrowForwardIcon />}
          >
            For sellers
          </Button>
        </Box>
      </Box>
    </>
  );
};

export default NavigationBar;
