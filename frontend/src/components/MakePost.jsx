import { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Tooltip,
  TextField,
  Typography,
  Alert,
  Fade,
  CircularProgress,
  Autocomplete,
  Backdrop,
} from "@mui/material";
import { alpha, keyframes } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import CheckIcon from "@mui/icons-material/Check";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import ControlPointDuplicateIcon from "@mui/icons-material/ControlPointDuplicate";
import ShopLocationStep from "./ShopLocation";
import ReviewStep from "./ReviewStep";
import { colors } from "../../theme";
import { useScanReceipt, useCreatePost } from "../api/post.api";
import { useGetProducts } from "../api/product.api";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";

const STEPS = ["Receipt & details", "Shop & location", "Review & submit"];
const CATEGORIES = [
  "Grocery",
  "Vegetables",
  "Fruits",
  "Meat & Fish",
  "Household",
];
const UNITS = ["kg", "g", "L", "ml", "pcs", "dozen", "pack"];
const CHECKLIST = [
  "Check product and price details",
  "Confirm the shop name",
  "Add the purchase location",
  "Review your receipt information",
];
const MAX_ITEMS = 20;

const taka = (n) => `৳${n.toFixed(2)}`;

const trim = (v) => (v ?? "").toString().trim();

/* ---------- product items ---------- */

const makeId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// One product line in the post. Each has a stable `id` used as the React key
// and as the key for its validation errors.
const newItem = (overrides = {}) => ({
  id: makeId(),
  productId: "", // id of the product picked from the server
  name: "",
  category: "",
  sizeValue: "",
  sizeUnit: "kg",
  qty: "1",
  price: "",
  ...overrides,
});

const itemTotal = (item) => (Number(item.qty) || 0) * (Number(item.price) || 0);

const validateItem = (item) => {
  const e = {};
  if (!trim(item.name)) e.name = "Product name is required";
  if (!trim(item.category)) e.category = "Category is required";
  if (
    trim(item.qty) === "" ||
    Number.isNaN(Number(item.qty)) ||
    Number(item.qty) < 1
  )
    e.qty = "Quantity is required";
  if (
    trim(item.price) === "" ||
    Number.isNaN(Number(item.price)) ||
    Number(item.price) < 0
  )
    e.price = "Unit price is required";
  return e;
};

// A card counts as completed once all of its required fields are valid.
const isItemComplete = (item) =>
  !!item && Object.keys(validateItem(item)).length === 0;

// Gemini returns plain fields without ids, so give every item a fresh id and
// make sure the list never drops below one card.
const normalizeItems = (items) => {
  const list = Array.isArray(items) ? items.map((it) => newItem(it)) : [];
  return list.length ? list : [newItem()];
};

// Errors for step 0 look like: { date?, items?: { [itemId]: { name?, category?, qty?, price? } } }

const validateStep = (step, form) => {
  const errors = {};
  if (step === 0) {
    if (!trim(form.date)) errors.date = "Purchase date is required";

    const itemErrors = {};
    form.items.forEach((item) => {
      const e = validateItem(item);
      if (Object.keys(e).length) itemErrors[item.id] = e;
    });
    if (Object.keys(itemErrors).length) errors.items = itemErrors;
  } else if (step === 1) {
    if (!trim(form.shop)) errors.shop = "Shop name is required";
    if (!trim(form.shopId) && !trim(form.location)) {
      errors.location =
        "Location is required when the shop isn't already registered";
    }
  }
  return errors;
};

// Local date as YYYY-MM-DD (what <input type="date"> expects)
const today = () => new Date().toLocaleDateString("en-CA");

// "2026-11-18" -> "18 Nov 2026" (for the summary card)
const formatDate = (iso) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

// date, notes, shop and location belong to the whole post.
// Everything about a single product lives inside `items`.
const getInitialForm = () => ({
  date: today(),
  notes: "None",
  shopId: "",
  shop: "",
  location: "",
  latitude: "",
  longitude: "",
  items: [
    newItem({
      name: "Miniket rice",
      category: "Grocery",
      sizeValue: "1",
      sizeUnit: "kg",
      qty: "2",
      price: "72",
    }),
  ],
});

/* ---------- small reusable pieces ---------- */

// Returns `value` after it has stopped changing for `delay` ms
function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// A trailing "*" in the label is shown in red so required fields stand out
const Field = ({ label, children }) => {
  const required = label.endsWith("*");
  const text = required ? label.slice(0, -1).trim() : label;
  return (
    <Box>
      <Typography variant="body2" fontWeight={700} mb={0.75}>
        {text}
        {required && (
          <Box component="span" sx={{ color: "error.main", ml: 0.5 }}>
            *
          </Box>
        )}
      </Typography>
      {children}
    </Box>
  );
};

const CardHeader = ({ title, subtitle, tag }) => (
  <>
    <Box
      sx={{
        p: 3,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}
    >
      <Box>
        <Typography variant="h6" fontWeight={700}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subtitle}
        </Typography>
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        fontWeight={700}
        letterSpacing={1}
      >
        {tag}
      </Typography>
    </Box>
    <Divider />
  </>
);

// Number input with − / + buttons. `integer` blocks decimals; `min` is the lowest allowed value.
const NumberField = ({
  value,
  onChange,
  integer = false,
  min = 0,
  error = false,
  helperText = "",
}) => {
  const step = (d) => onChange(String(Math.max(min, (Number(value) || 0) + d)));
  const clean = (v) => v.replace(integer ? /\D/g : /[^\d.]/g, "");
  const btn = {
    width: 26,
    height: 26,
    ml: 0.75,
    border: `1px solid ${colors.border}`,
    borderRadius: 1.5,
    color: "primary.main",
  };
  return (
    <TextField
      fullWidth
      value={value}
      onChange={(e) => onChange(clean(e.target.value))}
      onBlur={() => {
        if (trim(value) !== "")
          onChange(String(Math.max(min, Number(value) || 0)));
      }}
      type="text"
      error={error}
      helperText={helperText}
      inputProps={{ inputMode: integer ? "numeric" : "decimal" }}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton sx={btn} onClick={() => step(-1)}>
              <RemoveIcon sx={{ fontSize: 14 }} />
            </IconButton>
            <IconButton sx={btn} onClick={() => step(1)}>
              <AddIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  );
};

// Package size = a number + a unit picked from a list (e.g. "500" + "g")
export const UnitField = ({ value, unit, onValueChange, onUnitChange }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 1 }}>
    <TextField
      value={value}
      onChange={(e) => onValueChange(e.target.value.replace(/[^\d.]/g, ""))}
      inputProps={{ inputMode: "decimal" }}
    />
    <TextField
      select
      value={unit}
      onChange={(e) => onUnitChange(e.target.value)}
    >
      {UNITS.map((u) => (
        <MenuItem key={u} value={u}>
          {u}
        </MenuItem>
      ))}
    </TextField>
  </Box>
);

/* ---------- page sections ---------- */

// Steps before `active` are "done": green circle with a check, and clickable to go back
const StepTabs = ({ active = 0, onSelect }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
      gap: 2,
      mb: 4,
    }}
  >
    {STEPS.map((label, i) => {
      const isActive = i === active;
      const isDone = i < active;
      return (
        <Paper
          key={label}
          variant="outlined"
          onClick={isDone ? () => onSelect(i) : undefined}
          sx={{
            px: 2,
            py: 1.5,
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            cursor: isDone ? "pointer" : "default",
            bgcolor: isActive ? alpha(colors.plum, 0.05) : "background.paper",
            borderColor: isActive ? colors.plumSoft : "divider",
          }}
        >
          <Avatar
            sx={{
              width: 28,
              height: 28,
              fontSize: 13,
              fontWeight: 700,
              bgcolor: isDone
                ? "success.main"
                : isActive
                  ? "primary.main"
                  : colors.hairline,
              color: isDone || isActive ? "#fff" : "text.secondary",
            }}
          >
            {isDone ? <CheckIcon sx={{ fontSize: 16 }} /> : i + 1}
          </Avatar>
          <Typography
            variant="body2"
            fontWeight={600}
            color={isActive || isDone ? "text.primary" : "text.secondary"}
          >
            {label}
          </Typography>
        </Paper>
      );
    })}
  </Box>
);

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const ReceiptCard = ({ onExtracted }) => {
  const scan = useScanReceipt();
  const [fileError, setFileError] = useState("");
  const [preview, setPreview] = useState(null); // { url, name, size }
  const previewUrlRef = useRef("");

  const clearPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = "";
    }
    setPreview(null);
  };

  useEffect(
    () => () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    [],
  );

  const handleFile = (file) => {
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError("Please choose a JPG, PNG or WEBP image.");
      return;
    }
    if (file.size > MAX_SIZE) {
      setFileError("The file is larger than 10 MB.");
      return;
    }

    clearPreview();
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreview({ url, name: file.name, size: file.size });
    setFileError("");
    scan.mutate(file, { onSuccess: onExtracted });
  };

  const handleRemove = () => {
    if (scan.isPending) return;
    clearPreview();
    scan.reset();
    setFileError("");
  };

  const error = fileError || scan.error?.message;

  return (
    <Paper variant="outlined">
      <CardHeader
        title="Purchase receipt"
        subtitle="Upload a receipt and let AI help fill in the details."
        tag="OPTIONAL"
      />
      <Box sx={{ p: 3 }}>
        <Box
          component="label"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          sx={{
            display: "block",
            py: preview ? 2 : 5,
            px: preview ? 2 : 0,
            textAlign: "center",
            cursor: scan.isPending ? "progress" : "pointer",
            border: `1.5px dashed ${colors.border}`,
            borderRadius: 1,
            bgcolor: alpha(colors.blush, 0.4),
          }}
        >
          <input
            hidden
            type="file"
            accept={ALLOWED_TYPES.join(",")}
            disabled={scan.isPending}
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = ""; // lets the same file be chosen again
            }}
          />

          {preview ? (
            <Box>
              <Box
                sx={{
                  position: "relative",
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  borderRadius: 1,
                  overflow: "hidden",
                  bgcolor: "background.paper",
                  border: `1px solid ${colors.border}`,
                }}
              >
                <Box
                  component="img"
                  src={preview.url}
                  alt={`Receipt preview: ${preview.name}`}
                  sx={{
                    display: "block",
                    maxWidth: "100%",
                    maxHeight: 280,
                    width: "auto",
                    height: "auto",
                    objectFit: "contain",
                  }}
                />
                {scan.isPending && (
                  <Box
                    sx={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 1,
                      bgcolor: "rgba(255,255,255,0.75)",
                    }}
                  >
                    <CircularProgress size={32} />
                    <Typography sx={{ fontWeight: 700 }}>
                      Reading your receipt…
                    </Typography>
                  </Box>
                )}
              </Box>

              <Box
                sx={{
                  mt: 1.5,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                  flexWrap: "wrap",
                  textAlign: "left",
                }}
              >
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography
                    variant="body2"
                    fontWeight={700}
                    noWrap
                    title={preview.name}
                  >
                    {preview.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatFileSize(preview.size)} ·{" "}
                    <Box
                      component="span"
                      sx={{
                        color: scan.isError ? "error.main" : "success.main",
                      }}
                    >
                      {scan.isPending
                        ? "Reading receipt…"
                        : scan.isError
                          ? "Could not read receipt"
                          : "Receipt attached"}
                    </Box>
                  </Typography>
                </Box>

                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                >
                  <Button
                    component="a"
                    href={preview.url}
                    target="_blank"
                    rel="noreferrer"
                    size="small"
                    variant="outlined"
                    onClick={(e) => e.stopPropagation()}
                    sx={{ minWidth: 0, px: 1.5 }}
                  >
                    View
                  </Button>
                  {!scan.isPending && (
                    <IconButton
                      size="small"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleRemove();
                      }}
                      aria-label="Remove receipt preview"
                      title="Remove receipt"
                    >
                      <DeleteOutlinedIcon fontSize="small" />
                    </IconButton>
                  )}
                </Box>
              </Box>

              {!scan.isPending && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                  mt={1}
                >
                  Click or drop another image to replace
                </Typography>
              )}
            </Box>
          ) : scan.isPending ? (
            <>
              <CircularProgress size={32} />
              <Typography sx={{ fontWeight: 700 }} mt={1}>
                Reading your receipt…
              </Typography>
            </>
          ) : (
            <>
              <ReceiptLongOutlinedIcon sx={{ fontSize: 36 }} />
              <Typography sx={{ fontWeight: 700 }} mt={1}>
                Drop your receipt image here
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mt: "10px" }}
              >
                or browse files from your device
              </Typography>
              <Typography variant="caption" color="text.secondary">
                JPG, PNG or WEBP · Maximum 10 MB
              </Typography>
            </>
          )}
        </Box>

        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}

        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          mt={2}
        >
          ✦ AI assisted entry. Receipt details can be extracted automatically.
          Please review the suggested values and correct anything that does not
          look right before submitting.
        </Typography>
      </Box>
    </Paper>
  );
};

// Product name input. Sends what the user types to the server (debounced),
// shows matching catalog products, and also lets the user keep a custom name
// for a product that isn't in the system yet.
// Server response shape: { results: [{ id, label }] }
export const ProductNameField = ({
  value, // current product name (catalog label or custom text)
  productId, // selected product id, empty for a new/custom product
  onSelect, // called with { id, label } or null
  error,
  helperText,
}) => {
  const textValue = value || "";
  const inputValue = textValue;

  // Search while typing a custom name too, but not right after selecting a
  // catalog product (the selected label is already shown).
  const search =
    productId && inputValue.trim() === textValue.trim()
      ? ""
      : inputValue.trim();
  const debouncedSearch = useDebounce(search, 300);
  const { data, isFetching, isError } = useGetProducts(debouncedSearch);

  const fetched = debouncedSearch ? (data?.results ?? []) : [];

  // Only a catalog selection is stored as the Autocomplete value. A custom
  // product name stays in the controlled inputValue (value = null), so MUI
  // never treats it as an unmatched option and clears it on blur.
  const selected = value && productId ? { id: productId, label: value } : null;
  const options =
    selected && !fetched.some((p) => p.id === selected.id)
      ? [selected, ...fetched]
      : fetched;

  const isNewProduct = Boolean(textValue.trim()) && !productId;

  const noOptionsText = isError
    ? "Couldn't load products. You can still use this name."
    : !debouncedSearch
      ? "Type to search or add a new product"
      : "No matching product found. You can still use this name.";

  const labelOf = (option) =>
    typeof option === "string" ? option : (option?.label ?? "");

  return (
    <Autocomplete
      fullWidth
      freeSolo
      clearOnBlur={false}
      autoSelect={false}
      options={options}
      value={selected}
      inputValue={inputValue}
      onInputChange={(_e, text, reason) => {
        if (reason === "input" || reason === "clear") {
          onSelect(text.trim() ? { id: "", label: text } : null);
        }
      }}
      onChange={(_e, option, reason) => {
        if (typeof option === "string") {
          onSelect(option.trim() ? { id: "", label: option } : null);
        } else if (option && typeof option === "object") {
          onSelect({ id: option.id ?? "", label: option.label ?? "" });
        } else if (reason === "clear") {
          onSelect(null);
        }
      }}
      filterOptions={(x) => x} // the server does the filtering
      getOptionLabel={labelOf}
      isOptionEqualToValue={(option, selectedValue) =>
        option?.id && selectedValue?.id
          ? option.id === selectedValue.id
          : labelOf(option) === labelOf(selectedValue)
      }
      getOptionKey={(o) => (typeof o === "string" ? o : (o?.id ?? labelOf(o)))}
      loading={isFetching}
      noOptionsText={noOptionsText}
      loadingText="Searching…"
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Search or type a new product name"
          error={error}
          helperText={
            helperText ||
            (isNewProduct
              ? "New product — this name will be saved when you submit."
              : "")
          }
          slotProps={{
            ...params.slotProps,
            input: {
              ...params.slotProps.input,
              endAdornment: (
                <>
                  {isFetching ? (
                    <CircularProgress color="inherit" size={18} />
                  ) : null}
                  {params.slotProps.input.endAdornment}
                </>
              ),
            },
          }}
        />
      )}
    />
  );
};

// One product inside the "Purchase information" card
const ProductCard = ({
  item,
  index,
  errors = {},
  canRemove,
  canAdd,
  onChange,
  onDuplicate,
  onRemove,
}) => {
  const change = (key) => (value) => onChange(item.id, key, value);
  const text = (key) => (e) => change(key)(e.target.value);

  const hasErrors = Object.keys(errors).length > 0;
  const complete = isItemComplete(item);

  // Picking a catalog product keeps its id; typing a custom name clears the id
  // so the backend creates a new customer product during post submission.
  const handleSelectProduct = (option) => {
    if (!option) {
      change("productId")("");
      change("name")("");
      return;
    }
    if (typeof option === "string") {
      change("productId")("");
      change("name")(option);
      return;
    }
    change("productId")(option.id ?? "");
    change("name")(option.label ?? "");
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2.5,
        display: "grid",
        gap: 2.5,
        bgcolor: alpha(colors.plum, 0.03),
        borderColor: hasErrors ? "error.main" : colors.border,
        // Left edge shows status: plum = in progress, green = complete, red = errors
        borderLeft: "4px solid",
        borderLeftColor: hasErrors
          ? "error.main"
          : complete
            ? "success.main"
            : "primary.main",
        // Inputs turn white so they stand out from the tinted card
        "& .MuiOutlinedInput-root": { bgcolor: "background.paper" },
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 1,
        }}
      >
        <Box
          sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}
        >
          <Typography fontWeight={700} fontSize={16} noWrap>
            {trim(item.name) || "New product"}
          </Typography>
        </Box>
        <Box sx={{ display: "flex", flexShrink: 0 }}>
          <Tooltip title="Duplicate this product">
            <span>
              <IconButton
                size="small"
                disabled={!canAdd}
                onClick={() => onDuplicate(item.id)}
                aria-label={`Duplicate product ${index + 1}`}
              >
                <ControlPointDuplicateIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip
            title={
              canRemove
                ? "Remove this product"
                : "At least one product is required"
            }
          >
            <span>
              <IconButton
                size="small"
                disabled={!canRemove}
                onClick={() => onRemove(item.id)}
                aria-label={`Remove product ${index + 1}`}
              >
                <DeleteOutlinedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      </Box>

      <Field label="Product name *">
        <ProductNameField
          value={item.name}
          productId={item.productId}
          onSelect={handleSelectProduct}
          error={!!errors.name}
          helperText={errors.name || ""}
        />
      </Field>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 2.5,
        }}
      >
        <Field label="Category *">
          <TextField
            select
            fullWidth
            value={item.category}
            onChange={text("category")}
            error={!!errors.category}
            helperText={errors.category || ""}
          >
            {CATEGORIES.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </TextField>
        </Field>
        <Field label="Unit / package size">
          <UnitField
            value={item.sizeValue}
            unit={item.sizeUnit}
            onValueChange={change("sizeValue")}
            onUnitChange={change("sizeUnit")}
          />
        </Field>

        <Field label="Quantity *">
          <NumberField
            integer
            min={1}
            value={item.qty}
            onChange={change("qty")}
            error={!!errors.qty}
            helperText={errors.qty || ""}
          />
        </Field>
        <Field label="Unit price (৳) *">
          <NumberField
            value={item.price}
            onChange={change("price")}
            error={!!errors.price}
            helperText={errors.price || ""}
          />
        </Field>
      </Box>

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          pt: 1.5,
          borderTop: `1px dashed ${colors.border}`,
        }}
      >
        <Typography variant="caption" color="text.secondary">
          Quantity × unit price
        </Typography>
        <Typography fontWeight={800}>
          Subtotal {taka(itemTotal(item))}
        </Typography>
      </Box>
    </Paper>
  );
};

const SummaryCard = ({ form, total }) => {
  const filled = form.items.filter((i) => trim(i.name));
  const rows = [
    ["Shop", form.shop || "—"],
    ["Purchase date", formatDate(form.date)],
  ];
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography fontWeight={700} fontSize={17} mb={1}>
        Purchase summary
      </Typography>

      {filled.length === 0 ? (
        <>
          <Typography variant="body2" color="text.secondary" py={1.5}>
            Products you add will appear here.
          </Typography>
          <Divider />
        </>
      ) : (
        filled.map((item) => (
          <Box key={item.id}>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 2,
                py: 1.5,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" fontWeight={600} noWrap>
                  {item.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {item.qty || 0} × {item.sizeValue || "—"} {item.sizeUnit} ·{" "}
                  {taka(Number(item.price) || 0)} each
                </Typography>
              </Box>
              <Typography variant="body2" fontWeight={600}>
                {taka(itemTotal(item))}
              </Typography>
            </Box>
            <Divider />
          </Box>
        ))
      )}

      {rows.map(([label, value]) => (
        <Box key={label}>
          <Box
            sx={{ display: "flex", justifyContent: "space-between", py: 1.5 }}
          >
            <Typography variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography variant="body2" fontWeight={600}>
              {value}
            </Typography>
          </Box>
          <Divider />
        </Box>
      ))}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          pt: 2,
        }}
      >
        <Typography variant="body2" fontWeight={700}>
          Purchase total ({form.items.length}{" "}
          {form.items.length === 1 ? "product" : "products"})
        </Typography>
        <Typography fontSize={26} fontWeight={800}>
          {taka(total)}
        </Typography>
      </Box>
    </Paper>
  );
};

const ChecklistCard = () => (
  <Paper variant="outlined" sx={{ p: 3 }}>
    <Typography fontWeight={700} fontSize={17} mb={1.5}>
      Before you submit
    </Typography>
    {CHECKLIST.map((item) => (
      <Box
        key={item}
        sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.75 }}
      >
        <CheckIcon sx={{ fontSize: 16, color: "text.secondary" }} />
        <Typography variant="body2" color="text.secondary">
          {item}
        </Typography>
      </Box>
    ))}
  </Paper>
);

const HelpCard = () => (
  <Paper
    variant="outlined"
    sx={{
      p: 2.5,
      bgcolor: alpha(colors.yellow, 0.1),
      borderColor: alpha(colors.yellowDark, 0.7),
    }}
  >
    <Typography
      variant="body2"
      fontWeight={700}
      sx={{ color: "#6B4A00" }}
      mb={0.5}
    >
      ✦ Help improve local price data
    </Typography>
    <Typography variant="body2" color="text.secondary">
      Your purchase post helps nearby customers understand current prices.
      Receipt scanning is only a shortcut — you stay in control and can edit
      every field before submitting.
    </Typography>
  </Paper>
);

function SubmittingOverlay({ open, itemCount = 1 }) {
  return (
    <Backdrop
      open={open}
      sx={{
        zIndex: (theme) => theme.zIndex.modal + 1,
        bgcolor: "rgba(20, 10, 30, 0.45)",
        backdropFilter: "blur(4px)",
      }}
    >
      <Fade in={open} timeout={250}>
        <Paper
          role="status"
          aria-live="polite"
          elevation={8}
          sx={{
            px: 5,
            py: 4.5,
            borderRadius: 3,
            textAlign: "center",
            minWidth: 300,
          }}
        >
          <Box sx={{ position: "relative", display: "inline-flex", mb: 2.5 }}>
            <CircularProgress size={72} thickness={3.5} />
            <Box
              sx={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "primary.main",
              }}
            >
              <ReceiptLongIcon />
            </Box>
          </Box>

          <Typography fontWeight={800} fontSize={19}>
            Creating your post
          </Typography>
          <Typography color="text.secondary" fontSize={14} mt={0.75}>
            {itemCount === 1 ? "1 product" : `${itemCount} products`} · please
            don't close this page
          </Typography>
        </Paper>
      </Fade>
    </Backdrop>
  );
}

/* ------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------ */

const popIn = keyframes`
  from { transform: scale(0.6); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
`;
const ringOut = keyframes`
  from { transform: scale(1); opacity: 0.6; }
  to { transform: scale(1.8); opacity: 0; }
`;

// Pulls the message sent by the server (axios-style), with a safe fallback
const getErrorMessage = (err) =>
  err?.response?.data?.message ||
  err?.response?.data?.error ||
  err?.message ||
  "Could not submit the post. Please try again.";

/* ------------------------------------------------------------------
 * Page
 * ------------------------------------------------------------------ */

export default function MakePost() {
  const [step, setStep] = useState(0); // 0 = details, 1 = shop & location, 2 = review
  const [form, setForm] = useState(getInitialForm);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const createPost = useCreatePost();
  const pageTopRef = useRef(null);
  const didMountRef = useRef(false);

  // Move to the top of the form whenever the visible step changes (Next,
  // Back, tab click, returning to a step after a validation error, or submit).
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    pageTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step, submitted]);

  // Post-level fields: date, notes, shop, location
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const onText = (key) => (e) => set(key)(e.target.value);

  const updateItem = (id, key, value) => {
    setForm((f) => ({
      ...f,
      items: f.items.map((it) => (it.id === id ? { ...it, [key]: value } : it)),
    }));
    setErrors((e) => {
      if (!e.items?.[id]?.[key]) return e;
      const rest = { ...e.items[id] };
      delete rest[key];
      const items = { ...e.items };
      if (Object.keys(rest).length) items[id] = rest;
      else delete items[id];
      return { ...e, items: Object.keys(items).length ? items : undefined };
    });
  };

  const addItem = () =>
    setForm((f) => {
      if (f.items.length >= MAX_ITEMS) return f;
      // Only allow a new card once the last card is filled in and valid.
      if (!isItemComplete(f.items[f.items.length - 1])) return f;
      return { ...f, items: [...f.items, newItem()] };
    });

  const duplicateItem = (id) =>
    setForm((f) => {
      if (f.items.length >= MAX_ITEMS) return f;
      const index = f.items.findIndex((it) => it.id === id);
      if (index === -1) return f;
      const fields = { ...f.items[index] };
      delete fields.id;
      const items = [...f.items];
      items.splice(index + 1, 0, newItem(fields)); // gets a fresh id
      return { ...f, items };
    });

  const removeItem = (id) => {
    setForm((f) =>
      f.items.length <= 1
        ? f
        : { ...f, items: f.items.filter((it) => it.id !== id) },
    );
    setErrors((e) => {
      if (!e.items?.[id]) return e;
      const items = { ...e.items };
      delete items[id];
      return { ...e, items: Object.keys(items).length ? items : undefined };
    });
  };

  const total = form.items.reduce((sum, it) => sum + itemTotal(it), 0);

  const lastItem = form.items[form.items.length - 1];
  const canAddItem = form.items.length < MAX_ITEMS && isItemComplete(lastItem);

  const goNext = (fromStep) => {
    const stepErrors = validateStep(fromStep, form);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) setStep(fromStep + 1);
  };

  const goToStep = (target) => {
    setErrors({});
    setStep(target);
  };

  // Data shown on the review step; `step` is the step the Edit button goes back to.
  // One section per product, then the post-level details.
  const reviewSections = [
    ...form.items.map((item, i) => ({
      title: `Product ${i + 1}`,
      step: 0,
      rows: [
        ["Product", item.name],
        ["Category", item.category],
        ["Package size", `${item.sizeValue || "—"} ${item.sizeUnit}`],
        ["Quantity", item.qty],
        ["Unit price", taka(Number(item.price) || 0)],
        ["Subtotal", taka(itemTotal(item))],
      ],
    })),
    {
      title: "Purchase details",
      step: 0,
      rows: [
        ["Products", form.items.length],
        ["Total amount", taka(total)],
        ["Purchase date", formatDate(form.date)],
        ["Notes", form.notes || "—"],
      ],
    },
    {
      title: "Shop & location",
      step: 1,
      rows: [
        ["Shop", form.shop || "—"],
        ["Location", form.location || "—"],
      ],
    },
  ];

  const handleSubmit = async () => {
    if (submitting) return;

    const allErrors = { ...validateStep(0, form), ...validateStep(1, form) };
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      // A product with errors lives on step 0, so take the person back there
      if (allErrors.items || allErrors.date) setStep(0);
      else setStep(1);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const payload = {
        date: form.date,
        notes: form.notes,
        shop: {
          ...(trim(form.shopId) ? { id: trim(form.shopId) } : {}),
          name: form.shop,
          location: form.location,
          latitude: trim(form.latitude) || null,
          longitude: trim(form.longitude) || null,
        },
        total,
        items: form.items.map((item) => {
          const rest = { ...item };
          delete rest.id;
          return {
            ...rest,
            qty: Number(rest.qty),
            price: Number(rest.price),
            total: itemTotal({ qty: rest.qty, price: rest.price }),
          };
        }),
      };

      await createPost.mutateAsync(payload);
      setSubmitted(true);
    } catch (err) {
      setErrors({ submit: getErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  const startNewPost = () => {
    setForm(getInitialForm());
    setStep(0);
    setSubmitted(false);
    setErrors({});
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", pb: 6 }}>
      {/* Full-screen loading state while the post is being created */}
      <SubmittingOverlay open={submitting} itemCount={form.items.length} />

      <Box
        ref={pageTopRef}
        sx={{
          maxWidth: 1240,
          mx: "auto",
          px: 3,
          pt: 5,
          scrollMarginTop: "80px",
        }}
      >
        {/* Page title */}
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
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: "0.02em",
                lineHeight: 1.5,
                color: "text.secondary",
                mb: 1.5,
              }}
            >
              COMMUNITY CONTRIBUTIONS
            </Typography>
            <Typography
              component="h1"
              sx={{
                fontSize: 35,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                lineHeight: 1.2,
              }}
            >
              Create a Purchase Post
            </Typography>
            <Typography
              sx={{
                fontSize: 17,
                lineHeight: 1.5,
                color: "text.secondary",
                mt: 1.5,
                mb: 3,
              }}
            >
              Share what you bought, where you bought it, and help others
              compare local prices. You can add several products from the same
              shop in one post.
            </Typography>
          </Box>
          <Typography
            variant="caption"
            color="text.secondary"
            fontWeight={600}
            sx={{ mt: 3.5 }}
          >
            Example post · Not submitted
          </Typography>
        </Box>

        <StepTabs
          active={submitted ? STEPS.length : step}
          onSelect={(i) => !submitted && !submitting && goToStep(i)}
        />

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 400px" },
            gap: 3,
            alignItems: "start",
          }}
        >
          {/* Left column: changes with the step */}
          <Box sx={{ display: "grid", gap: 3 }}>
            {step === 0 && (
              <>
                <ReceiptCard
                  onExtracted={(data) => {
                    const { items, ...postFields } = data ?? {};
                    const hasItems = Array.isArray(items);
                    setForm((old) => ({
                      ...old,
                      ...postFields,
                      ...(hasItems ? { items: normalizeItems(items) } : {}),
                    }));
                    setErrors((e) => ({ ...e, items: undefined }));
                  }}
                />

                <Paper variant="outlined">
                  <CardHeader
                    title="Purchase information"
                    subtitle="Enter or edit the details of your purchase."
                    tag="* REQUIRED"
                  />
                  <Box sx={{ p: 3, display: "grid", gap: 2.5 }}>
                    <Box
                      sx={{ display: "flex", alignItems: "center", gap: 1.25 }}
                    >
                      <Avatar
                        sx={{
                          width: 26,
                          height: 26,
                          fontSize: 13,
                          fontWeight: 700,
                          bgcolor: "primary.main",
                        }}
                      >
                        1
                      </Avatar>
                      <Typography fontWeight={700} fontSize={17}>
                        What did you purchase?
                      </Typography>
                    </Box>

                    <Box sx={{ maxWidth: { sm: 280 } }}>
                      <Field label="Purchase date *">
                        <TextField
                          fullWidth
                          type="date"
                          value={form.date}
                          onChange={onText("date")}
                          inputProps={{ max: today() }}
                          error={!!errors.date}
                          helperText={errors.date || ""}
                        />
                      </Field>
                    </Box>

                    {form.items.map((item, i) => (
                      <ProductCard
                        key={item.id}
                        item={item}
                        index={i}
                        errors={errors.items?.[item.id]}
                        canRemove={form.items.length > 1}
                        canAdd={
                          form.items.length < MAX_ITEMS && isItemComplete(item)
                        }
                        onChange={updateItem}
                        onDuplicate={duplicateItem}
                        onRemove={removeItem}
                      />
                    ))}

                    <Button
                      variant="outlined"
                      startIcon={<AddIcon />}
                      onClick={addItem}
                      disabled={!canAddItem}
                      sx={{
                        height: 44,
                        justifySelf: "start",
                        color: "primary.main",
                        borderStyle: "dashed",
                        borderColor: "primary.main",
                        bgcolor: "background.paper",
                      }}
                    >
                      Add another product
                    </Button>
                    {form.items.length >= MAX_ITEMS ? (
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        mt={-1.5}
                      >
                        You can add up to {MAX_ITEMS} products per post.
                      </Typography>
                    ) : (
                      !isItemComplete(lastItem) && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          mt={-1.5}
                        >
                          Complete the current product before adding another.
                        </Typography>
                      )
                    )}

                    <Divider />

                    <Box sx={{ maxWidth: { sm: 280 } }}>
                      <Field label="Total amount (৳)">
                        <TextField
                          fullWidth
                          value={taka(total)}
                          InputProps={{ readOnly: true }}
                          sx={{
                            "& .MuiOutlinedInput-root": {
                              bgcolor: alpha(colors.plum, 0.06),
                            },
                            "& input": { fontWeight: 800 },
                          }}
                        />
                      </Field>
                    </Box>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      mt={-1.5}
                    >
                      Calculated from each product's quantity × unit price.
                    </Typography>

                    <Field label="Additional notes (optional)">
                      <TextField
                        fullWidth
                        multiline
                        rows={3}
                        value={form.notes}
                        onChange={onText("notes")}
                        sx={{ "& .MuiOutlinedInput-root": { height: "auto" } }}
                      />
                    </Field>
                  </Box>
                </Paper>

                {/* Actions */}
                <Box
                  sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5 }}
                >
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setForm(getInitialForm());
                      setErrors({});
                    }}
                    sx={{
                      height: 44,
                      color: "primary.main",
                      borderColor: "divider",
                      bgcolor: "background.paper",
                    }}
                  >
                    Reset example
                  </Button>
                  <Button
                    variant="contained"
                    endIcon={<ArrowForwardIcon />}
                    onClick={() => goNext(0)}
                    sx={{ height: 44 }}
                  >
                    Continue to shop & location
                  </Button>
                </Box>
              </>
            )}

            {step === 1 && (
              <ShopLocationStep
                form={form}
                onChange={(key, value) => set(key)(value)}
                onBack={() => goToStep(0)}
                onNext={() => goNext(1)}
                shopError={errors.shop}
                locationError={errors.location}
              />
            )}

            {step === 2 && !submitted && (
              <ReviewStep
                sections={reviewSections}
                onEdit={goToStep}
                onBack={() => goToStep(1)}
                onSubmit={handleSubmit}
                submitting={submitting}
                error={errors.submit}
              />
            )}

            {submitted && (
              <Paper variant="outlined" sx={{ overflow: "hidden" }}>
                {/* Header */}
                <Box
                  sx={{
                    px: 3,
                    pt: 5,
                    pb: 4,
                    textAlign: "center",
                    bgcolor: (t) => alpha(t.palette.success.main, 0.08),
                  }}
                >
                  <Box
                    sx={{
                      position: "relative",
                      width: 72,
                      height: 72,
                      mx: "auto",
                      mb: 2.5,
                      "&::after": {
                        content: '""',
                        position: "absolute",
                        inset: 0,
                        borderRadius: "50%",
                        border: "2px solid",
                        borderColor: "success.main",
                        animation: `${ringOut} 0.9s ease-out 0.25s 1 both`,
                      },
                      "@media (prefers-reduced-motion: reduce)": {
                        "&::after": { animation: "none" },
                      },
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 72,
                        height: 72,
                        bgcolor: "success.main",
                        boxShadow: (t) =>
                          `0 8px 20px ${alpha(t.palette.success.main, 0.35)}`,
                        animation: `${popIn} 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.3) both`,
                        "@media (prefers-reduced-motion: reduce)": {
                          animation: "none",
                        },
                      }}
                    >
                      <CheckIcon sx={{ fontSize: 40 }} />
                    </Avatar>
                  </Box>

                  <Typography
                    component="h2"
                    fontWeight={800}
                    fontSize={24}
                    letterSpacing="-0.01em"
                  >
                    Your post is live
                  </Typography>
                  <Typography color="text.secondary" mt={1}>
                    {form.items.length === 1
                      ? "Thanks for helping the community compare local prices."
                      : `Thanks for sharing ${form.items.length} products with the community.`}
                  </Typography>
                </Box>

                {/* Recap */}
                <Box sx={{ p: 3, display: "grid", gap: 2.5 }}>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      border: 1,
                      borderColor: "divider",
                      borderRadius: 2,
                      textAlign: "center",
                    }}
                  >
                    {[
                      ["Products", form.items.length],
                      ["Total", taka(total)],
                      ["Purchased", formatDate(form.date)],
                    ].map(([label, value], i) => (
                      <Box
                        key={label}
                        sx={{
                          py: 1.75,
                          px: 1,
                          borderLeft: i === 0 ? 0 : 1,
                          borderColor: "divider",
                        }}
                      >
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          fontWeight={600}
                        >
                          {label}
                        </Typography>
                        <Typography fontWeight={800} fontSize={17} mt={0.25}>
                          {value}
                        </Typography>
                      </Box>
                    ))}
                  </Box>

                  {form.shop && (
                    <Typography
                      color="text.secondary"
                      fontSize={14}
                      textAlign="center"
                    >
                      Bought at{" "}
                      <Box
                        component="span"
                        sx={{ color: "text.primary", fontWeight: 700 }}
                      >
                        {form.shop}
                      </Box>
                      {form.location ? `, ${form.location}` : ""}
                    </Typography>
                  )}

                  <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={startNewPost}
                    sx={{ height: 44, justifySelf: "center", px: 3 }}
                  >
                    Post another purchase
                  </Button>
                </Box>
              </Paper>
            )}
          </Box>

          {/* Right column */}
          <Box sx={{ display: "grid", gap: 3 }}>
            <SummaryCard form={form} total={total} />
            <ChecklistCard />
            <HelpCard />
          </Box>

          <Typography
            color="text.secondary"
            display="block"
            sx={{ textAlign: "center", fontSize: "0.8em" }}
            mt={2}
          >
            By submitting, you confirm that the purchase information is accurate
            to the best of your knowledge.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
