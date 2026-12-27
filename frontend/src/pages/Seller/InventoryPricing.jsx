import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Box,
  Button,
  ButtonBase,
  Checkbox,
  CircularProgress,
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
import { useCategories } from "../../api/product.api";
import {
  useCreateShopProduct,
  useGetShopProducts,
  useUpdateShopProduct,
} from "../../api/shop.api";
import { ProductNameField, UnitField } from "../../components/MakePost";
import { useSellerShop } from "./useSellerShop";

const LOW_STOCK_LIMIT = 10;
const STALE_AFTER_DAYS = 6;

const CATEGORY_EMOJI = [
  ["produce", "🥬"],
  ["vegetable", "🥬"],
  ["fruit", "🍎"],
  ["grocery", "🛒"],
  ["dairy", "🥚"],
  ["egg", "🥚"],
  ["meat", "🍗"],
  ["chicken", "🍗"],
  ["fish", "🐟"],
  ["bakery", "🍞"],
  ["beverage", "🥤"],
  ["drink", "🥤"],
  ["snack", "🍪"],
  ["spice", "🧂"],
];

const categoryEmoji = (category = "") =>
  CATEGORY_EMOJI.find(([key]) => category.toLowerCase().includes(key))?.[1] ??
  "🛍️";

// Shape of an API shop product -> shape used by this page.
function toProduct(item) {
  const category = item.product?.category ?? "Uncategorized";
  const updated = item.lastUpdatedAt
    ? new Date(item.lastUpdatedAt).getTime()
    : null;
  const staleDays = updated
    ? Math.max(0, Math.floor((Date.now() - updated) / (24 * 60 * 60 * 1000)))
    : 0;

  const communityPrice = item.product?.sourcePrice;

  return {
    id: item.id,
    name: item.product?.name ?? "Unknown product",
    size: item.product?.unit || "1 pc",
    category,
    price: Number(item.price) || 0,
    stock: item.stockQuantity ?? null,
    availability: item.availability ?? "unknown",
    communityPrice:
      communityPrice == null ? null : Number(communityPrice),
    emoji: categoryEmoji(category),
    stale: staleDays >= STALE_AFTER_DAYS,
    staleDays,
    image: item.product?.imageUrl || null,
  };
}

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
  unknown: { label: "Unknown", bg: "#F1ECE2", color: "#6B6257" },
};

const getStatus = ({ stock, availability }) => {
  const hasStock = stock != null && stock !== "";
  if (availability === "out_of_stock" || (hasStock && Number(stock) <= 0))
    return "out_of_stock";
  if (availability === "unknown" && !hasStock) return "unknown";
  return hasStock && Number(stock) <= LOW_STOCK_LIMIT
    ? "low_stock"
    : "in_stock";
};

const attentionNote = (product) => {
  const status = getStatus(product);
  if (status === "out_of_stock") return "Out of stock";
  if (status === "low_stock") return "Running low";
  return product.stale ? `Not updated in ${product.staleDays}d` : null;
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
  if (failed || !product.image) {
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
  const status = STATUS_OPTIONS[getStatus(product)];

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
          <Typography sx={valueSx}>{product.stock ?? "—"}</Typography>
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
          {product.communityPrice != null ? (
            <Typography sx={{ ...valueSx, fontSize: 12 }}>
              {formatPrice(product.communityPrice)}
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
          placeholder="0"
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

// Shared popup frame for adding and editing a product.
function FormDialog({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  submitLabel,
  valid,
  busy = false,
  error = "",
  onSubmit,
  children,
}) {
  const submit = (e) => {
    e.preventDefault();
    if (valid && !busy) onSubmit();
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      aria-labelledby="product-dialog-title"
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
            gap: 2,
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
              {eyebrow}
            </Typography>
            <Typography
              id="product-dialog-title"
              component="h2"
              sx={{
                mt: "8px",
                fontSize: 24,
                fontWeight: 700,
                color: "primary.main",
              }}
            >
              {title}
            </Typography>
            <Typography sx={{ ...muted, mt: "4px", fontSize: 13 }}>
              {subtitle}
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

        {children}

        {error && (
          <Typography
            role="alert"
            sx={{
              mt: "16px",
              px: "12px",
              py: "10px",
              borderRadius: "8px",
              bgcolor: "error.light",
              color: "error.main",
              fontSize: 13,
            }}
          >
            {error}
          </Typography>
        )}

        <Box sx={{ display: "flex", gap: "12px", mt: "24px" }}>
          <Button
            variant="outlined"
            onClick={onClose}
            disabled={busy}
            sx={{ ...outlinedSx, width: 130 }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!valid || busy}
            sx={{ ...buttonSx, flex: 1 }}
          >
            {submitLabel}
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}

function EditDialog({ open, product, onClose, onSave }) {
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(
    product.stock == null ? "" : String(product.stock),
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      await onSave(product.id, {
        price: Number(price),
        stock: Number(stock),
      });
    } catch (err) {
      setSubmitError(err?.message || "Could not update the product.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      eyebrow="Edit product"
      title={product.name}
      subtitle={`${product.size} · ${product.category}`}
      submitLabel={submitting ? "Saving..." : "Confirm changes"}
      valid={Number(price) > 0 && stock !== ""}
      busy={submitting}
      error={submitError}
      onSubmit={submit}
    >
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
    </FormDialog>
  );
}

const fieldLabelSx = {
  mb: "9px",
  fontSize: 13,
  fontWeight: 600,
  color: "primary.main",
};

function AddProductDialog({ open, onClose, onAdd }) {
  const [name, setName] = useState("");
  const [productId, setProductId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [unitValue, setUnitValue] = useState("1");
  const [unit, setUnit] = useState("kg");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const {
    data: categoriesData,
    isLoading: categoriesLoading,
    isError: categoriesError,
  } = useCategories();
  const categoryOptions = categoriesData?.items ?? [];
  const selectedCategoryId =
    categoryId || categoryOptions[0]?.id || "";

  const valid =
    Boolean(name.trim() && selectedCategoryId) &&
    Number(unitValue) > 0 &&
    Number(price) > 0 &&
    stock !== "";

  const handleSelectProduct = (option) => {
    setProductId(option?.id ?? "");
    setName(option?.label ?? "");
  };

  const submit = async () => {
    if (!valid || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      await onAdd({
        productId: productId || undefined,
        name: name.trim(),
        categoryId: selectedCategoryId,
        unitValue: Number(unitValue),
        unit,
        price: Number(price),
        stock: Number(stock),
      });
    } catch (err) {
      setSubmitError(err?.message || "Could not add the product.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      eyebrow="New product"
      title="Add product"
      subtitle="Enter the product details, price and quantity."
      submitLabel={submitting ? "Adding..." : "Add product"}
      valid={valid}
      busy={submitting}
      error={submitError}
      onSubmit={submit}
    >
      <Box sx={{ mt: "22px" }}>
        <Typography sx={fieldLabelSx}>Product name</Typography>
        <ProductNameField
          value={name}
          productId={productId}
          onSelect={handleSelectProduct}
        />
      </Box>

      <Box sx={{ mt: "18px" }}>
        <Typography sx={fieldLabelSx}>Unit / package size</Typography>
        <UnitField
          value={unitValue}
          unit={unit}
          onValueChange={setUnitValue}
          onUnitChange={setUnit}
        />
      </Box>

      <Box sx={{ mt: "18px" }}>
        <Typography sx={fieldLabelSx}>Category</Typography>
        <Select
          value={selectedCategoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          displayEmpty
          input={<InputBase />}
          IconComponent={KeyboardArrowDownIcon}
          disabled={categoriesLoading || categoryOptions.length === 0}
          inputProps={{ "aria-label": "Category" }}
          sx={{
            width: "100%",
            height: 44,
            px: "12px",
            fontSize: 14,
            color: "primary.main",
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            borderRadius: "9px",
            "&.Mui-focused": { borderColor: "primary.main" },
            "& .MuiSelect-select": {
              p: 0,
              height: "100%",
              display: "flex",
              alignItems: "center",
            },
            "& .MuiSelect-icon": {
              fontSize: 16,
              top: "calc(50% - 8px)",
              right: 8,
            },
            "&.Mui-disabled": { bgcolor: "#F7F4EF" },
          }}
        >
          {categoryOptions.length === 0 && (
            <MenuItem value="" disabled sx={{ fontSize: 13 }}>
              {categoriesLoading
                ? "Loading categories..."
                : categoriesError
                  ? "Could not load categories"
                  : "No categories available"}
            </MenuItem>
          )}
          {categoryOptions.map((category) => (
            <MenuItem
              key={category.id}
              value={category.id}
              sx={{ fontSize: 13 }}
            >
              {category.name}
            </MenuItem>
          ))}
        </Select>
      </Box>

      <Stepper
        label="Price (BDT)"
        value={price}
        onChange={setPrice}
        min={1}
        pattern={/[^\d.]/g}
      />
      <Stepper
        label="Quantity"
        value={stock}
        onChange={setStock}
        min={0}
        pattern={/\D/g}
      />
    </FormDialog>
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

// Downloads the given rows as a CSV file that Excel can open.
function exportCsv(shopName, rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[=+\-@]/.test(text)) text = `'${text}`; // stop spreadsheet formulas
    return `"${text.replace(/"/g, '""')}"`;
  };
  const lines = [
    ["Name", "Category", "Unit", "Price (BDT)", "Stock", "Status"],
    ...rows.map((p) => [
      p.name,
      p.category,
      p.size,
      p.price,
      p.stock,
      STATUS_OPTIONS[getStatus(p)].label,
    ]),
  ];
  const csv =
    "\uFEFF" + lines.map((line) => line.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${shopName}-inventory.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

const pageSx = {
  maxWidth: 1280,
  mx: "auto",
  px: { xs: 2, md: "40px" },
  pt: "36px",
  pb: "40px",
};
const titleSx = {
  fontSize: 32,
  fontWeight: 700,
  lineHeight: "45px",
  color: "primary.main",
};

function ShopInventory({ shop, initialProducts }) {
  const createShopProduct = useCreateShopProduct(shop.id);
  const updateShopProduct = useUpdateShopProduct(shop.id);
  const [selected, setSelected] = useState(() => new Set());
  // "session" changes on every open, so the dialog starts from the saved values.
  const [editor, setEditor] = useState({ id: null, open: false, session: 0 });
  const [savedId, setSavedId] = useState(null);
  const [adder, setAdder] = useState({ open: false, session: 0 });
  const openAdder = () =>
    setAdder((c) => ({ open: true, session: c.session + 1 }));
  const closeAdder = () => setAdder((c) => ({ ...c, open: false }));
  const openEditor = (id) =>
    setEditor((c) => ({ id, open: true, session: c.session + 1 }));
  const closeEditor = () => setEditor((c) => ({ ...c, open: false }));

  const products = initialProducts.map(toProduct);
  const categories = [...new Set(products.map((p) => p.category))];

  // Filters live in the URL, as on the Products page.
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get("category");
  const statusParam = searchParams.get("status") ?? "";
  const category = categories.includes(categoryParam) ? categoryParam : "";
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
      (!status || getStatus(p) === status),
  );
  const allSelected =
    items.length > 0 && items.every((p) => selected.has(p.id));
  const someSelected = !allSelected && items.some((p) => selected.has(p.id));
  const editing = products.find((p) => p.id === editor.id);
  const count = (key) => products.filter((p) => getStatus(p) === key).length;
  const exportRows =
    selected.size > 0 ? products.filter((p) => selected.has(p.id)) : items;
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

  const saveProduct = async (id, changes) => {
    await updateShopProduct.mutateAsync({
      id,
      price: changes.price,
      stockQuantity: changes.stock,
    });
    setSavedId(id);
    closeEditor();
  };

  const addProduct = async (details) => {
    const created = await createShopProduct.mutateAsync({
      productId: details.productId,
      name: details.name,
      categoryId: details.categoryId,
      unitValue: details.unitValue,
      unit: details.unit,
      price: details.price,
      stockQuantity: details.stock,
    });
    // Clear the filters (keeping storeId) so the new product is visible.
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("category");
      next.delete("status");
      return next;
    });
    setSavedId(created.id);
    closeAdder();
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
              {shop.name}
            </Typography>
            <Typography
              sx={{ mt: "6px", fontSize: 14, color: "text.secondary" }}
            >
              Update stock levels, adjust pricing, and review community price
              reports.
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: "12px" }}>
            <Button
              variant="outlined"
              sx={outlinedSx}
              disabled={exportRows.length === 0}
              onClick={() => exportCsv(shop.name, exportRows)}
            >
              Export CSV
            </Button>
            <Button
              variant="contained"
              startIcon={<AddRoundedIcon />}
              onClick={openAdder}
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
          <StatCard value="—" label="Monthly revenue" accent={colors.plum} />
          <StatCard value="—" label="Store views" accent="#1F5A8A" />
          <StatCard
            value={pad(products.length)}
            label="Total products"
            accent="divider"
          />
          <StatCard
            value={pad(count("in_stock") + count("low_stock"))}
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
                options={categories.map((c) => [c, c])}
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
                {products.length === 0
                  ? "No products have been listed for this store yet."
                  : "No products match these filters."}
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
      <AddProductDialog
        key={`add-${adder.session}`}
        open={adder.open}
        onClose={closeAdder}
        onAdd={addProduct}
      />
    </Box>
  );
}

function InventoryStatus({
  title = "Inventory & Pricing",
  message,
  loading,
  error,
}) {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Box sx={pageSx}>
        <Typography component="h1" sx={titleSx}>
          {title}
        </Typography>
        <Box
          sx={{
            ...panelSx,
            mt: "24px",
            py: 10,
            px: 2,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px",
          }}
        >
          {loading && <CircularProgress size={28} aria-label="Loading" />}
          <Typography
            role={error ? "alert" : undefined}
            sx={{
              textAlign: "center",
              fontSize: 14,
              color: error ? "error.main" : "text.secondary",
            }}
          >
            {message}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

export default function InventoryPricing() {
  const shops = useSellerShop();
  const shop = shops.selectedShop;
  const canManage = Boolean(shop?.id && shop.isVerified);
  const products = useGetShopProducts(shop?.id, { enabled: canManage });

  if (shops.isLoading)
    return <InventoryStatus message="Loading your stores..." loading />;
  if (shops.isError)
    return (
      <InventoryStatus
        message={shops.error?.message || "Could not load your stores."}
        error
      />
    );
  if (!shop)
    return (
      <InventoryStatus message="You haven’t registered a store yet. Register a new store to start managing inventory." />
    );
  if (!shop.isVerified) {
    return (
      <InventoryStatus
        title={shop.name}
        message="This store is not verified yet. Please contact the admin to enable inventory management."
      />
    );
  }
  if (products.isLoading)
    return (
      <InventoryStatus
        title={shop.name}
        message="Loading shop products..."
        loading
      />
    );
  if (products.isError) {
    return (
      <InventoryStatus
        title={shop.name}
        message={products.error?.message || "Could not load shop products."}
        error
      />
    );
  }

  return (
    <ShopInventory
      key={shop.id}
      shop={shop}
      initialProducts={products.data ?? []}
    />
  );
}
