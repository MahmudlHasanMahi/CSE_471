import { useEffect, useState } from "react";
import { Link as RouterLink, useLocation } from "react-router-dom";
import {
  Box,
  Button,
  ButtonBase,
  ClickAwayListener,
  IconButton,
  InputBase,
  Paper,
  Typography,
} from "@mui/material";
import ShoppingBasketOutlinedIcon from "@mui/icons-material/ShoppingBasketOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CloseIcon from "@mui/icons-material/Close";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import { useProductList } from "../../api/product.api";
import { designColors, priceLabel } from "./format";

const NAV_ITEMS = [
  { label: "Products", path: "/products" },
  { label: "Shops & Bazaars", path: "/shops-bazaars" },
  { label: "Price Trends", path: "/price-trends" },
  { label: "Community", path: "" },
];

function SearchBox({ search, onSearch }) {
  const [text, setText] = useState(search);
  const [debounced, setDebounced] = useState(search);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const { data, isError } = useProductList(
    { search: debounced, limit: 3 },
    { enabled: open && !!debounced },
  );

  const submit = (value) => {
    setText(value);
    setOpen(false);
    onSearch(value.trim());
  };

  return (
    <ClickAwayListener onClickAway={() => setOpen(false)}>
      <Box sx={{ position: "relative", flex: "1 1 260px" }}>
        <Box
          component="form"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            submit(text);
          }}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            height: 46,
            pl: "14px",
            pr: "5px",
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
            <IconButton size="small" aria-label="Clear search" onClick={() => submit("")}>
              <CloseIcon sx={{ fontSize: 18 }} />
            </IconButton>
          )}
          <IconButton
            type="submit"
            aria-label="Search"
            sx={{
              width: 36,
              height: 36,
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
            sx={{ position: "absolute", top: 54, left: 0, right: 0, zIndex: 10, overflow: "hidden" }}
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
                {isError ? "Search is unavailable right now" : `Products matching “${debounced}”`}
              </span>
              {data && <span>{data.total} results</span>}
            </Box>
            {data?.items.map((item) => (
              <ButtonBase
                key={item.id}
                onClick={() => submit(item.name)}
                sx={{
                  display: "flex",
                  width: "100%",
                  justifyContent: "space-between",
                  gap: 2,
                  px: 2,
                  py: 1.5,
                  textAlign: "left",
                  fontFamily: "inherit",
                  borderTop: 1,
                  borderColor: "divider",
                  "&:hover": { bgcolor: "action.hover" },
                }}
              >
                <Box>
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{item.name}</Typography>
                  <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                    {item.unit}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 600 }}>
                    {priceLabel(item, "–")}
                  </Typography>
                  {item.inStock != null && (
                    <Box
                      component="span"
                      sx={{
                        px: 1,
                        py: "2px",
                        borderRadius: "4px",
                        fontSize: 11,
                        bgcolor: item.inStock ? designColors.inStockBg : designColors.outBg,
                        color: item.inStock ? designColors.inStockText : designColors.outText,
                      }}
                    >
                      {item.inStock ? "In stock" : "Out of stock"}
                    </Box>
                  )}
                </Box>
              </ButtonBase>
            ))}
          </Paper>
        )}
      </Box>
    </ClickAwayListener>
  );
}

export default function ProductsHeader({ search, onSearch }) {
  const { pathname } = useLocation();
  // "/community" or "/seller", whichever section this page is mounted in
  const base = `/${pathname.split("/")[1]}`;

  return (
    <Box component="header" sx={{ bgcolor: "background.paper" }}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "24px",
          minHeight: 100,
          px: { xs: 2, md: "40px" },
          py: 2,
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: "12px", width: { md: 260 } }}>
          <Box
            sx={{
              width: 42,
              height: 42,
              display: "grid",
              placeItems: "center",
              borderRadius: "12px",
              bgcolor: "secondary.main",
            }}
          >
            <ShoppingBasketOutlinedIcon sx={{ fontSize: 26 }} />
          </Box>
          <Box>
            <Typography sx={{ fontSize: 21, fontWeight: 700, lineHeight: "29px" }}>
              Bazaar & Shop
            </Typography>
            <Typography
              sx={{
                fontSize: 10,
                fontWeight: 600,
                lineHeight: "14px",
                letterSpacing: "1.7px",
                color: "text.secondary",
              }}
            >
              PRICE TRACKER
            </Typography>
          </Box>
        </Box>

        {/* Location and language are static until those features exist */}
        <Box sx={{ display: "flex", alignItems: "center", gap: "8px", width: 148 }}>
          <LocationOnOutlinedIcon sx={{ fontSize: 19 }} />
          <Box>
            <Typography sx={{ fontSize: 10, lineHeight: "14px", color: "text.secondary" }}>
              Your location
            </Typography>
            <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: "20px" }}>
              Dhaka
            </Typography>
          </Box>
          <KeyboardArrowDownIcon sx={{ fontSize: 16 }} />
        </Box>

        <SearchBox key={search} search={search} onSearch={onSearch} />

        <Box sx={{ display: "flex", alignItems: "center", gap: "4px", width: 60 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>EN</Typography>
          <KeyboardArrowDownIcon sx={{ fontSize: 16 }} />
        </Box>

        <Button
          variant="contained"
          href="/login/"
          sx={{ width: 108, height: 44, borderRadius: "8px" }}
        >
          Sign in
        </Button>
      </Box>

      <Box
        component="nav"
        sx={{
          display: "flex",
          alignItems: "stretch",
          gap: "32px",
          height: 58,
          px: { xs: 2, md: "40px" },
          overflowX: "auto",
          borderTop: 1,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        {NAV_ITEMS.map(({ label, path }) => {
          const active = path === "/products";
          return (
            <Box
              key={label}
              component={RouterLink}
              to={`${base}${path}`}
              aria-current={active ? "page" : undefined}
              sx={{
                display: "flex",
                alignItems: "center",
                flexShrink: 0,
                px: active ? "14px" : 0,
                boxSizing: "border-box",
                borderBottom: "3px solid",
                borderColor: active ? "secondary.main" : "transparent",
                textDecoration: "none",
                fontSize: 13,
                fontWeight: active ? 600 : 500,
                color: active ? "text.primary" : "text.secondary",
              }}
            >
              {label}
            </Box>
          );
        })}
        <Box
          component="a"
          href="/seller"
          sx={{
            display: "flex",
            alignItems: "center",
            flexShrink: 0,
            gap: "8px",
            ml: "auto",
            textDecoration: "none",
            fontSize: 12,
            fontWeight: 500,
            color: "text.secondary",
          }}
        >
          <StorefrontOutlinedIcon sx={{ fontSize: 17 }} />
          For sellers
          <ArrowForwardIcon sx={{ fontSize: 16 }} />
        </Box>
      </Box>
    </Box>
  );
}
