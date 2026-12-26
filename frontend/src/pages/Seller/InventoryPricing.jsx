import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Box,
  Button,
  ButtonBase,
  Checkbox,
  Dialog,
  InputBase,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import WarningRoundedIcon from "@mui/icons-material/WarningRounded";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { colors } from "../../../theme";
import { designColors, formatPrice } from "../../components/products/format";

const LOW_STOCK_LIMIT = 10;

// id, name, size, category, price, stock, communityPrice, communityReports, emoji, stale
const DUMMY_PRODUCTS = [
  [
    "miniket-rice",
    "Miniket rice",
    "1 kg",
    "Grocery",
    72,
    40,
    70,
    3,
    "🍚",
    false,
  ],
  [
    "masoor-dal",
    "Masoor dal",
    "1 kg",
    "Grocery",
    132,
    25,
    null,
    0,
    "🥣",
    false,
  ],
  [
    "soybean-oil",
    "Soybean oil",
    "1 litre",
    "Grocery",
    172,
    6,
    175,
    2,
    "🛢️",
    false,
  ],
  ["red-onion", "Red onion", "1 kg", "Produce", 60, 35, 62, 4, "🧅", true],
  ["potato", "Potato", "1 kg", "Produce", 40, 0, 42, 1, "🥔", true],
  ["farm-eggs", "Farm eggs", "1 piece", "Dairy", 13, 120, 12, 5, "🥚", false],
  [
    "fresh-tomato",
    "Fresh tomato",
    "1 kg",
    "Produce",
    78,
    8,
    null,
    0,
    "🍅",
    false,
  ],
].map(
  ([
    id,
    name,
    size,
    category,
    price,
    stock,
    communityPrice,
    communityReports,
    emoji,
    stale,
  ]) => ({
    id,
    name,
    size,
    category,
    price,
    stock,
    communityPrice,
    communityReports,
    emoji,
    stale,
    image: `/images/products/${id}.png`,
  }),
);

const CATEGORIES = [...new Set(DUMMY_PRODUCTS.map((p) => p.category))];

const STATUS_OPTIONS = {
  in_stock: {
    label: "In Stock",
    bg: designColors.inStockBg,
    color: designColors.inStockText,
  },
  low_stock: { label: "Low Stock", bg: "#FBF0CC", color: "#7A5B0A" },
  out_of_stock: {
    label: "Out of Stock",
    bg: designColors.outBg,
    color: designColors.outText,
  },
};

const getStatus = (stock) => {
  if (stock === 0) return "out_of_stock";
  return stock <= LOW_STOCK_LIMIT ? "low_stock" : "in_stock";
};

const attentionNote = ({ stock, stale }) => {
  if (getStatus(stock) === "out_of_stock") return "Out of stock";
  if (getStatus(stock) === "low_stock") return "Running low";
  return stale ? "Not updated in 6d" : null;
};

const muted = { fontSize: 12, lineHeight: "17px", color: "text.secondary" };
const panelSx = {
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
};
const sideHeadingSx = {
  display: "flex",
  alignItems: "center",
  gap: "6px",
  pb: "16px",
  mb: "12px",
  borderBottom: 1,
  borderColor: "divider",
  fontSize: 15,
  fontWeight: 600,
  color: "primary.main",
};
const buttonSx = {
  height: 42,
  px: "20px",
  borderRadius: "7px",
  fontSize: 13,
  fontWeight: 600,
  textTransform: "none",
};
const outlinedSx = {
  ...buttonSx,
  color: "primary.main",
  bgcolor: "background.paper",
  borderColor: "divider",
  "&:hover": { bgcolor: "background.default", borderColor: "primary.main" },
};
const selectSx = {
  minWidth: 140,
  height: 38,
  px: "14px",
  fontSize: 13,
  color: "primary.main",
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "7px",
  "& .MuiSelect-icon": { fontSize: 16, top: "calc(50% - 8px)", right: 8 },
};
const checkboxSx = {
  p: 0,
  color: "text.secondary",
  "& .MuiSvgIcon-root": { fontSize: 20 },
  "&.Mui-checked, &.MuiCheckbox-indeterminate": { color: "primary.main" },
};

const noMotion = "@media (prefers-reduced-motion: reduce)";

function StatCard({ value, label, accent }) {
  return (
    <Box
      sx={{
        ...panelSx,
        px: "20px",
        py: "22px",
        borderLeft: "5px solid",
        borderLeftColor: accent,
      }}
    >
      <Typography
        sx={{
          fontSize: 26,
          fontWeight: 700,
          lineHeight: "34px",
          color: "primary.main",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </Typography>
      <Typography
        sx={{
          ...muted,
          mt: "6px",
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
        }}
      >
        {label}
      </Typography>
    </Box>
  );
}

function FilterSelect({ label, value, allLabel, options, onChange }) {
  return (
    <Select
      value={value}
      displayEmpty
      onChange={(e) => onChange(e.target.value)}
      input={<InputBase />}
      IconComponent={KeyboardArrowDownIcon}
      inputProps={{ "aria-label": label }}
      sx={selectSx}
    >
      <MenuItem value="" sx={{ fontSize: 13 }}>
        {allLabel}
      </MenuItem>
      {options.map(([key, text]) => (
        <MenuItem key={key} value={key} sx={{ fontSize: 13 }}>
          {text}
        </MenuItem>
      ))}
    </Select>
  );
}

// Shows the photo, or the emoji if the file is missing.
function ProductImage({ product }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <Box
        component="span"
        role="img"
        aria-label={product.name}
        sx={{ fontSize: 56 }}
      >
        {product.emoji}
      </Box>
    );
  }
  return (
    <Box
      component="img"
      src={product.image}
      alt={product.name}
      onError={() => setFailed(true)}
      sx={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        objectFit: "cover",
      }}
    />
  );
}

function Row({ label, children }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "4px",
        minHeight: 24,
      }}
    >
      <Typography sx={muted}>{label}</Typography>
      {children}
    </Box>
  );
}

const valueSx = {
  fontSize: 14,
  fontWeight: 700,
  color: "primary.main",
  fontVariantNumeric: "tabular-nums",
};
const badgeSx = {
  px: "10px",
  py: "3px",
  borderRadius: "20px",
  fontSize: 11,
  fontWeight: 600,
  lineHeight: "16px",
  whiteSpace: "nowrap",
};

function ProductCard({
  product,
  selected,
  saved,
  onToggle,
  onEdit,
  onSavedShown,
}) {
  const status = STATUS_OPTIONS[getStatus(product.stock)];
  const reports = product.communityReports;

  return (
    <Box
      component="article"
      onClick={() => onEdit(product.id)}
      onAnimationEnd={(e) => e.target === e.currentTarget && onSavedShown()}
      sx={{
        ...panelSx,
        overflow: "hidden",
        cursor: "pointer",
        borderColor: selected ? "primary.main" : "divider",
        transition:
          "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
        "& img": { transition: "transform 0.35s ease" },
        "&:hover": {
          borderColor: colors.plumSoft,
          transform: "translateY(-3px)",
          boxShadow: "0 8px 20px rgba(80, 40, 70, 0.10)",
        },
        "&:hover img": { transform: "scale(1.04)" },
        ...(saved && {
          animation: "savedPulse 1.2s ease-out",
          "@keyframes savedPulse": {
            from: { boxShadow: `0 0 0 3px ${designColors.inStockText}` },
            to: { boxShadow: "0 0 0 3px transparent" },
          },
        }),
        [noMotion]: {
          transition: "none",
          "&:hover": { transform: "none" },
          "& img, &:hover img": { transition: "none", transform: "none" },
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          aspectRatio: "3 / 2",
          overflow: "hidden",
          display: "grid",
          placeItems: "center",
          bgcolor: "#F1ECE2",
        }}
      >
        <ProductImage product={product} />
        <Checkbox
          checked={selected}
          onClick={(e) => e.stopPropagation()}
          onChange={() => onToggle(product.id)}
          inputProps={{ "aria-label": `Select ${product.name}` }}
          sx={{
            ...checkboxSx,
            position: "absolute",
            top: 10,
            left: 10,
            p: "3px",
            borderRadius: "6px",
            bgcolor: "background.paper",
            "&:hover": { bgcolor: "background.paper" },
          }}
        />
        <Button
          variant="outlined"
          aria-label={`Edit ${product.name}`}
          sx={{
            ...outlinedSx,
            position: "absolute",
            top: 10,
            right: 10,
            height: 28,
            minWidth: 44,
            px: "10px",
            fontSize: 12,
            color: "text.secondary",
          }}
        >
          Edit
        </Button>
      </Box>

      <Box
        sx={{ p: "14px", display: "flex", flexDirection: "column", gap: "7px" }}
      >
        <Box>
          <Typography
            component="h3"
            noWrap
            sx={{ fontSize: 15, fontWeight: 600, color: "primary.main" }}
          >
            {product.name}
          </Typography>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "5px",
              mt: "5px",
              mb: "7px",
            }}
          >
            <Typography sx={muted}>{product.size}</Typography>
            <Box
              component="span"
              sx={{
                ...muted,
                fontSize: 11,
                fontWeight: 600,
                px: "7px",
                borderRadius: "4px",
                bgcolor: "#F3EFE8",
              }}
            >
              {product.category}
            </Box>
          </Box>
        </Box>
        <Row label="Price">
          <Typography sx={valueSx}>{formatPrice(product.price)}</Typography>
        </Row>
        <Row label="Stock Qty">
          <Typography sx={valueSx}>{product.stock}</Typography>
        </Row>
        <Row label="Status">
          <Box sx={{ display: "flex", gap: "5px" }}>
            {product.stale && (
              <Box
                component="span"
                sx={{
                  ...badgeSx,
                  px: "7px",
                  borderRadius: "5px",
                  bgcolor: designColors.outBg,
                  color: designColors.outText,
                }}
              >
                Stale
              </Box>
            )}
            <Box
              component="span"
              sx={{ ...badgeSx, bgcolor: status.bg, color: status.color }}
            >
              {status.label}
            </Box>
          </Box>
        </Row>
        <Row label="Community Data">
          {reports > 0 ? (
            <Typography sx={{ ...valueSx, fontSize: 12 }}>
              {formatPrice(product.communityPrice)}{" "}
              <Box component="span" sx={{ fontSize: 10.5, fontWeight: 400 }}>
                ({reports} {reports === 1 ? "report" : "reports"})
              </Box>
            </Typography>
          ) : (
            <Typography sx={{ ...muted, fontSize: 11 }}>No data</Typography>
          )}
        </Row>
      </Box>
    </Box>
  );
}

const stepSx = {
  width: 44,
  height: 42,
  border: 1,
  borderColor: "divider",
  borderRadius: "7px",
  fontSize: 18,
  color: "primary.main",
  transition: "background-color 0.15s, transform 0.1s",
  "&:hover": { bgcolor: designColors.buttonTint },
  "&:active": { transform: "scale(0.94)" },
};

function Stepper({ label, value, onChange, min, pattern }) {
  const step = (by) =>
    onChange(String(Math.max(min, (Number(value) || 0) + by)));
  return (
    <Box sx={{ mt: "22px" }}>
      <Typography
        sx={{ mb: "9px", fontSize: 13, fontWeight: 600, color: "primary.main" }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          p: "4px",
          border: 1,
          borderColor: "divider",
          borderRadius: "9px",
          "&:focus-within": { borderColor: "primary.main" },
        }}
      >
        <ButtonBase
          aria-label={`Decrease ${label}`}
          onClick={() => step(-1)}
          sx={stepSx}
        >
          −
        </ButtonBase>
        <InputBase
          value={value}
          onChange={(e) => onChange(e.target.value.replace(pattern, ""))}
          inputProps={{
            inputMode: "decimal",
            "aria-label": label,
            style: { textAlign: "center" },
          }}
          sx={{ flex: 1, fontSize: 20, fontWeight: 700, color: "primary.main" }}
        />
        <ButtonBase
          aria-label={`Increase ${label}`}
          onClick={() => step(1)}
          sx={stepSx}
        >
          +
        </ButtonBase>
      </Box>
    </Box>
  );
}

function EditDialog({ open, product, onClose, onSave }) {
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(String(product.stock));
  const valid = Number(price) > 0 && stock !== "";

  const submit = (e) => {
    e.preventDefault();
    if (valid)
      onSave(product.id, {
        price: Number(price),
        stock: Number(stock),
        stale: false,
      });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="edit-product-title"
      sx={{
        "& .MuiBackdrop-root": { bgcolor: "rgba(45, 25, 40, 0.28)" },
        "& .MuiDialog-paper": {
          width: 460,
          m: 2,
          borderRadius: "16px",
          bgcolor: "background.paper",
        },
      }}
    >
      <Box
        component="form"
        onSubmit={submit}
        sx={{ p: { xs: "20px", sm: "28px" } }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <Box>
            <Typography
              sx={{
                ...muted,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
              }}
            >
              Edit product
            </Typography>
            <Typography
              id="edit-product-title"
              component="h2"
              sx={{
                mt: "8px",
                fontSize: 24,
                fontWeight: 700,
                color: "primary.main",
              }}
            >
              {product.name}
            </Typography>
            <Typography sx={{ ...muted, mt: "4px", fontSize: 13 }}>
              {product.size} · {product.category}
            </Typography>
          </Box>
          <ButtonBase
            aria-label="Close"
            onClick={onClose}
            sx={{ ...stepSx, width: 40, height: 40 }}
          >
            <CloseRoundedIcon sx={{ fontSize: 17 }} />
          </ButtonBase>
        </Box>

        <Typography sx={{ ...muted, mt: "22px", fontSize: 13 }}>
          Adjust the values, then confirm your changes.
        </Typography>
        <Stepper
          label="Price (BDT)"
          value={price}
          onChange={setPrice}
          min={1}
          pattern={/[^\d.]/g}
        />
        <Stepper
          label="Stock quantity"
          value={stock}
          onChange={setStock}
          min={0}
          pattern={/\D/g}
        />

        <Typography
          sx={{
            ...muted,
            mt: "24px",
            px: "12px",
            py: "13px",
            borderRadius: "8px",
            bgcolor: "#F3EFE8",
          }}
        >
          Stock status updates automatically on confirmation.
        </Typography>

        <Box sx={{ display: "flex", gap: "12px", mt: "20px" }}>
          <Button
            variant="outlined"
            onClick={onClose}
            sx={{ ...outlinedSx, width: 130 }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!valid}
            sx={{ ...buttonSx, flex: 1 }}
          >
            Confirm changes
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}

function NeedsAttention({ products, onEdit }) {
  const items = products.filter(attentionNote);
  return (
    <Box
      sx={{
        ...panelSx,
        p: "18px",
        bgcolor: "#FEF9EC",
        borderColor: colors.yellowDark,
      }}
    >
      <Typography component="h2" sx={sideHeadingSx}>
        <WarningRoundedIcon sx={{ fontSize: 16 }} /> Needs Attention
      </Typography>
      {items.length === 0 && (
        <Typography sx={muted}>Everything is up to date.</Typography>
      )}
      {items.map((item) => (
        <Box
          key={item.id}
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            py: "10px",
            "& + &": { borderTop: 1, borderColor: "divider" },
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              noWrap
              sx={{ fontSize: 13, fontWeight: 600, color: "primary.main" }}
            >
              {item.name}
            </Typography>
            <Typography sx={muted}>{attentionNote(item)}</Typography>
          </Box>
          <ButtonBase
            aria-label={`Edit ${item.name}`}
            onClick={() => onEdit(item.id)}
            sx={{
              width: 30,
              height: 30,
              flexShrink: 0,
              borderRadius: "50%",
              color: "primary.main",
              bgcolor: designColors.buttonTint,
              "& svg": { transition: "transform 0.15s" },
              "&:hover": { bgcolor: colors.blush },
              "&:hover svg": { transform: "translateX(2px)" },
              [noMotion]: { "& svg": { transition: "none" } },
            }}
          >
            <ArrowForwardRoundedIcon sx={{ fontSize: 15 }} />
          </ButtonBase>
        </Box>
      ))}
    </Box>
  );
}

function QuickTips() {
  return (
    <Box sx={{ ...panelSx, p: "18px" }}>
      <Typography component="h2" sx={sideHeadingSx}>
        Quick Tips
      </Typography>
      <Box
        component="ul"
        sx={{
          ...muted,
          m: 0,
          pl: "16px",
          lineHeight: "20px",
          "& li + li": { mt: "14px" },
          "& li::marker": { color: "primary.main" },
        }}
      >
        <li>Set qty to 0 to automatically mark as Out of Stock.</li>
        <li>
          <b>Community Prices</b> show what users are scanning from receipts.
          Match them to win the Buy Box.
        </li>
        <li>
          Click <b>Edit</b> on any card to update pricing or quantities without
          opening a new page.
        </li>
      </Box>
    </Box>
  );
}

export default function InventoryPricing() {
  const [products, setProducts] = useState(DUMMY_PRODUCTS);
  const [selected, setSelected] = useState(() => new Set());
  // "session" changes on every open, so the dialog starts from the saved values.
  const [editor, setEditor] = useState({ id: null, open: false, session: 0 });
  const [savedId, setSavedId] = useState(null);
  const openEditor = (id) =>
    setEditor((c) => ({ id, open: true, session: c.session + 1 }));
  const closeEditor = () => setEditor((c) => ({ ...c, open: false }));

  // Filters live in the URL, as on the Products page.
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get("category");
  const statusParam = searchParams.get("status") ?? "";
  const category = CATEGORIES.includes(categoryParam) ? categoryParam : "";
  const status = Object.hasOwn(STATUS_OPTIONS, statusParam) ? statusParam : "";

  const setFilter = (key, value) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const items = products.filter(
    (p) =>
      (!category || p.category === category) &&
      (!status || getStatus(p.stock) === status),
  );
  const allSelected =
    items.length > 0 && items.every((p) => selected.has(p.id));
  const someSelected = !allSelected && items.some((p) => selected.has(p.id));
  const editing = products.find((p) => p.id === editor.id);
  const count = (key) =>
    products.filter((p) => getStatus(p.stock) === key).length;
  const pad = (n) => String(n).padStart(2, "0");

  const toggleProduct = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () =>
    setSelected((current) => {
      const next = new Set(current);
      items.forEach((p) => (allSelected ? next.delete(p.id) : next.add(p.id)));
      return next;
    });

  const saveProduct = (id, changes) => {
    setProducts((current) =>
      current.map((p) => (p.id === id ? { ...p, ...changes } : p)),
    );
    setSavedId(id);
    closeEditor();
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Box
        sx={{
          maxWidth: 1280,
          mx: "auto",
          px: { xs: 2, md: "40px" },
          pt: "36px",
          pb: "40px",
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Box>
            <Typography
              component="h1"
              sx={{
                fontSize: 32,
                fontWeight: 700,
                lineHeight: "45px",
                color: "primary.main",
              }}
            >
              Karim General Store
            </Typography>
            <Typography
              sx={{ mt: "6px", fontSize: 14, color: "text.secondary" }}
            >
              Update stock levels, adjust pricing, and review community price
              reports.
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: "12px" }}>
            <Button variant="outlined" sx={outlinedSx}>
              Export CSV
            </Button>
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              sx={buttonSx}
            >
              Add Product
            </Button>
          </Box>
        </Box>

        <Box
          sx={{
            display: "grid",
            gap: "16px",
            mt: "24px",
            gridTemplateColumns: {
              xs: "repeat(2, minmax(0, 1fr))",
              sm: "repeat(3, minmax(0, 1fr))",
              md: "repeat(5, minmax(0, 1fr))",
            },
          }}
        >
          <StatCard
            value={formatPrice(45200)}
            label="Monthly revenue"
            accent={colors.plum}
          />
          <StatCard value="1250" label="Store views" accent="#1F5A8A" />
          <StatCard
            value={pad(products.length)}
            label="Total products"
            accent="divider"
          />
          <StatCard
            value={pad(count("in_stock"))}
            label="In stock"
            accent={designColors.inStockText}
          />
          <StatCard
            value={pad(count("out_of_stock"))}
            label="Out of stock"
            accent="divider"
          />
        </Box>

        <Box
          sx={{
            display: "grid",
            gap: "20px",
            mt: "24px",
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              lg: "minmax(0, 1fr) 260px",
            },
          }}
        >
          <Box
            component="section"
            aria-label="Inventory"
            sx={{ ...panelSx, minWidth: 0 }}
          >
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "12px",
                p: "14px 16px",
                borderBottom: 1,
                borderColor: "divider",
              }}
            >
              <Box
                component="label"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  mr: "12px",
                  cursor: "pointer",
                }}
              >
                <Checkbox
                  checked={allSelected}
                  indeterminate={someSelected}
                  onChange={toggleAll}
                  sx={checkboxSx}
                />
                <Typography
                  sx={{ fontSize: 14, fontWeight: 600, color: "primary.main" }}
                >
                  Select All
                </Typography>
              </Box>
              <FilterSelect
                label="Filter by category"
                value={category}
                allLabel="All Categories"
                options={CATEGORIES.map((c) => [c, c])}
                onChange={(value) => setFilter("category", value)}
              />
              <FilterSelect
                label="Filter by status"
                value={status}
                allLabel="All Statuses"
                options={Object.entries(STATUS_OPTIONS).map(([key, option]) => [
                  key,
                  option.label,
                ])}
                onChange={(value) => setFilter("status", value)}
              />
              {selected.size > 0 && (
                <Typography sx={{ ...muted, ml: "auto" }}>
                  {selected.size} selected
                </Typography>
              )}
            </Box>

            {items.length > 0 ? (
              <Box
                sx={{
                  display: "grid",
                  gap: "16px",
                  p: "16px",
                  gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    sm: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(3, minmax(0, 1fr))",
                  },
                }}
              >
                {items.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    selected={selected.has(product.id)}
                    onToggle={toggleProduct}
                    saved={savedId === product.id}
                    onEdit={openEditor}
                    onSavedShown={() => setSavedId(null)}
                  />
                ))}
              </Box>
            ) : (
              <Typography
                sx={{ py: 8, textAlign: "center", color: "text.secondary" }}
              >
                No products match these filters.
              </Typography>
            )}
          </Box>

          <Box
            component="aside"
            sx={{ display: "flex", flexDirection: "column", gap: "16px" }}
          >
            <NeedsAttention products={products} onEdit={openEditor} />
            <QuickTips />
          </Box>
        </Box>
      </Box>

      {editing && (
        <EditDialog
          key={editor.session}
          open={editor.open}
          product={editing}
          onClose={closeEditor}
          onSave={saveProduct}
        />
      )}
    </Box>
  );
}
