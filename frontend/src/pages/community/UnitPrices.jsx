import { useEffect, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Chip,
  CircularProgress,
  Container,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { useGetProducts, useProductList } from "../../api/product.api";
import { useUnitPrices } from "../../api/unit-price.api";

const currency = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
});
const reportDate = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium" });
const standardizedUnits = new Set(["kg", "l", "pcs"]);

function formatPrice(value) {
  if (value == null || value === "" || !Number.isFinite(Number(value))) return "—";
  return currency.format(Number(value));
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : reportDate.format(date);
}

function ProductPicker({ value, onChange }) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const text = input.trim();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(text), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const catalog = useProductList({ page: 1, limit: 25 }, { enabled: !text });
  const suggestions = useGetProducts(text === search ? search : "");
  const query = text ? suggestions : catalog;
  const loading = (text && text !== search) || query.isFetching;
  const results = text
    ? (suggestions.isPlaceholderData ? [] : suggestions.data?.results ?? [])
    : catalog.data?.items ?? [];
  const options = value && !results.some((item) => item.id === value.id)
    ? [value, ...results]
    : results;

  return (
    <Autocomplete
      options={options}
      value={value}
      onChange={(_, product) => {
        onChange(product);
        setInput("");
      }}
      onInputChange={(_, nextInput, reason) => {
        if (reason === "input" || reason === "clear" || reason === "blur") setInput(reason === "input" ? nextInput : "");
      }}
      getOptionKey={(item) => item.id}
      getOptionLabel={(item) => item.label ?? [item.brand, item.name].filter(Boolean).join(" · ")}
      isOptionEqualToValue={(option, product) => option.id === product.id}
      filterOptions={(items) => items}
      filterSelectedOptions
      loading={Boolean(loading)}
      noOptionsText={query.isError ? "Unable to load products" : "No matching products"}
      renderInput={(params) => (
        <TextField {...params} label="Registered product" helperText="Type to search the catalog by product name or brand." />
      )}
    />
  );
}

function UnitPriceTable({ items }) {
  // Only compare rows that use the same standardized unit.
  const bestByUnit = new Map();
  const rows = items.map((item) => {
    const unit = item.standardizedUnit ?? item.standardUnit;
    const price = item.standardizedPrice ?? item.unitPrice;
    const valid = standardizedUnits.has(unit) && price != null && price !== "" && Number.isFinite(Number(price));
    if (valid) bestByUnit.set(unit, Math.min(bestByUnit.get(unit) ?? Infinity, Number(price)));
    return { item, unit, price, valid };
  });

  return (
    <TableContainer component={Paper} variant="outlined" tabIndex={0} aria-label="Scrollable unit-price comparison">
      <Table aria-label="Reported shop prices by package and standard unit" sx={{ minWidth: 620 }}>
        <TableHead>
          <TableRow>
            <TableCell>Shop</TableCell>
            <TableCell>Package</TableCell>
            <TableCell align="right">Reported price</TableCell>
            <TableCell>Reported date</TableCell>
            <TableCell align="right">Standardized price</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(({ item, unit, price, valid }, index) => {
            const best = valid && Number(price) === bestByUnit.get(unit);
            return (
              <TableRow key={item.id ?? `${item.shop?.id ?? item.shopId}-${index}`} sx={best ? { bgcolor: "action.selected" } : undefined}>
                <TableCell component="th" scope="row">
                  <Typography fontWeight={600}>{item.shop?.name ?? item.shopName}</Typography>
                  <Typography variant="body2" color="text.secondary">{item.shop?.location}</Typography>
                </TableCell>
                <TableCell>{[item.packageQuantity, String(item.packageUnit ?? item.unit ?? "").replace(/^1\s+(?=\D)/, "")].filter((value) => value != null && value !== "").join(" ") || "—"}</TableCell>
                <TableCell align="right">{formatPrice(item.reportedPrice ?? item.price)}</TableCell>
                <TableCell>{formatDate(item.reportedAt ?? item.purchasedAt)}</TableCell>
                <TableCell align="right">
                  <Stack alignItems="flex-end" spacing={0.5}>
                    <Typography variant="body2" fontWeight={best ? 700 : 400}>
                      {valid ? `${formatPrice(price)} / ${unit}` : "—"}
                    </Typography>
                    {best && <Chip size="small" label="Best unit price" color="success" variant="outlined" />}
                  </Stack>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default function UnitPrices() {
  const [product, setProduct] = useState(null);
  const comparison = useUnitPrices(product?.id);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1" fontWeight={800}>Unit price comparison</Typography>
          <Typography color="text.secondary">Compare reported prices per kilogram, liter, or piece across shops.</Typography>
        </Box>
        <Box sx={{ maxWidth: 520 }}>
          <ProductPicker value={product} onChange={setProduct} />
        </Box>
        {product && comparison.isPending && <CircularProgress size={24} aria-label="Loading unit prices" />}
        {comparison.isError && <Alert severity="error">{comparison.error.message}</Alert>}
        {comparison.isSuccess && (comparison.data.length ? (
          <UnitPriceTable items={comparison.data} />
        ) : (
          <Alert severity="info">No comparable prices have been reported for this product yet.</Alert>
        ))}
      </Stack>
    </Container>
  );
}
