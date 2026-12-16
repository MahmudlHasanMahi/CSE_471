import { useState } from "react";
import {
  Box,
  ButtonBase,
  Checkbox,
  Divider,
  FormControlLabel,
  InputBase,
  Slider,
  Typography,
} from "@mui/material";

export const PRICE_MIN = 0;
export const PRICE_MAX = 1000;

const heading = { fontSize: 16, fontWeight: 600, lineHeight: "22px" };
const subheading = { fontSize: 13, fontWeight: 600, lineHeight: "18px" };

function CategoryRow({ label, count, selected, onClick }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-pressed={selected}
      sx={{
        width: "100%",
        height: 38,
        px: "12px",
        mb: "4px",
        justifyContent: "space-between",
        borderRadius: "7px",
        fontFamily: "inherit",
        bgcolor: selected ? "secondary.main" : "transparent",
        "&:hover": { bgcolor: selected ? "secondary.main" : "action.hover" },
      }}
    >
      <Box component="span" sx={{ fontSize: 13, fontWeight: selected ? 600 : 400 }}>
        {label}
      </Box>
      <Box
        component="span"
        sx={{
          fontSize: 11,
          fontWeight: 500,
          color: selected ? "text.primary" : "text.secondary",
        }}
      >
        {count}
      </Box>
    </ButtonBase>
  );
}

function PriceRange({ minPrice, maxPrice, onCommit }) {
  const [range, setRange] = useState([minPrice, maxPrice]);

  const commit = ([low, high]) => {
    const clamp = (n) => Math.min(Math.max(n || 0, PRICE_MIN), PRICE_MAX);
    const next = [clamp(low), clamp(high)].sort((a, b) => a - b);
    setRange(next);
    onCommit(next);
  };

  return (
    <>
      <Box sx={{ px: "10px", mt: "10px" }}>
        <Slider
          value={range}
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={10}
          onChange={(_, value) => setRange(value)}
          onChangeCommitted={(_, value) => commit(value)}
          getAriaLabel={(i) => (i === 0 ? "Minimum price" : "Maximum price")}
          sx={{
            "& .MuiSlider-thumb": {
              width: 20,
              height: 20,
              bgcolor: "background.paper",
              border: "2px solid currentColor",
            },
            "& .MuiSlider-rail": { opacity: 0.2 },
          }}
        />
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", mt: "4px" }}>
        {range.map((value, i) => (
          <InputBase
            key={i}
            value={value.toLocaleString("en-US")}
            startAdornment={<Box component="span" sx={{ mr: "4px" }}>৳</Box>}
            onChange={(e) => {
              const digits = Number(e.target.value.replace(/\D/g, ""));
              setRange((r) => r.map((v, j) => (j === i ? digits : v)));
            }}
            onBlur={() => commit(range)}
            onKeyDown={(e) => e.key === "Enter" && commit(range)}
            slotProps={{
              input: {
                inputMode: "numeric",
                "aria-label": i === 0 ? "Minimum price" : "Maximum price",
              },
            }}
            sx={{
              width: 104,
              height: 38,
              px: "12px",
              fontSize: 12,
              fontWeight: 500,
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: "6px",
            }}
          />
        ))}
      </Box>
    </>
  );
}

function Option({ label, checked, onChange }) {
  return (
    <FormControlLabel
      label={label}
      control={
        <Checkbox
          size="small"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          sx={{ p: 0, mr: "10px", "& svg": { fontSize: 20 } }}
        />
      }
      sx={{
        display: "flex",
        m: 0,
        mb: "7px",
        height: 26,
        "& .MuiFormControlLabel-label": { fontSize: 12 },
      }}
    />
  );
}

// Availability and price source are visual only for now: the list API has
// no shop data to filter them by.
const DEFAULT_OPTIONS = {
  inStockOnly: false,
  local: true,
  online: true,
  community: true,
};

export default function ProductFilters({
  categories,
  total,
  categoryId,
  minPrice,
  maxPrice,
  onCategory,
  onPrice,
  onReset,
}) {
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const set = (key) => (value) => setOptions((o) => ({ ...o, [key]: value }));

  return (
    <Box component="aside">
      <Typography component="h2" sx={{ ...heading, mb: "14px" }}>
        Categories
      </Typography>
      <CategoryRow
        label="All products"
        count={total}
        selected={!categoryId}
        onClick={() => onCategory("")}
      />
      {categories.map((category) => (
        <CategoryRow
          key={category.id}
          label={category.name}
          count={category.count}
          selected={category.id === categoryId}
          onClick={() => onCategory(category.id)}
        />
      ))}

      <Divider sx={{ my: "22px" }} />

      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Typography component="h2" sx={heading}>
          Filters
        </Typography>
        <ButtonBase
          onClick={() => {
            setOptions(DEFAULT_OPTIONS);
            onReset();
          }}
          sx={{ fontFamily: "inherit", fontSize: 12, fontWeight: 500, color: "text.secondary" }}
        >
          Reset
        </ButtonBase>
      </Box>

      <Typography sx={{ ...subheading, mt: "22px" }}>Price range</Typography>
      <Typography sx={{ fontSize: 11, color: "text.secondary", mt: "6px" }}>
        Per listed quantity
      </Typography>
      <PriceRange
        // remount when the URL changes, so Reset and Back update the controls
        key={`${minPrice}-${maxPrice}`}
        minPrice={minPrice}
        maxPrice={maxPrice}
        onCommit={onPrice}
      />

      <Divider sx={{ my: "24px" }} />

      <Typography sx={{ ...subheading, mb: "13px" }}>Availability</Typography>
      <Option
        label="All products"
        checked={!options.inStockOnly}
        onChange={() => set("inStockOnly")(false)}
      />
      <Option
        label="In stock nearby"
        checked={options.inStockOnly}
        onChange={set("inStockOnly")}
      />

      <Divider sx={{ mt: "12px", mb: "24px" }} />

      <Typography sx={{ ...subheading, mb: "13px" }}>Price source</Typography>
      <Option label="Local shops & bazaars" checked={options.local} onChange={set("local")} />
      <Option label="Online retailers" checked={options.online} onChange={set("online")} />
      <Option
        label="Community submissions"
        checked={options.community}
        onChange={set("community")}
      />
    </Box>
  );
}
