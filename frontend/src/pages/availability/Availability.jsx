import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useProductList } from "../../api/product.api";
import { useAvailability, useManageAvailability, useUpdateAvailability } from "../../api/availability.api";

const STATUS_OPTIONS = [
  { value: "in_stock", label: "In stock", color: "success.main" },
  { value: "low_in_stock", label: "Low in stock", color: "warning.main" },
  { value: "out_of_stock", label: "Out of stock", color: "error.main" },
];

const statusLabel = (value) => STATUS_OPTIONS.find((option) => option.value === value)?.label ?? "Not updated";

export default function Availability({ management = false }) {
  return management ? <ManageAvailability /> : <CustomerAvailability />;
}

function CustomerAvailability() {
  const [productId, setProductId] = useState("");
  const products = useProductList({ page: 1, limit: 100 });
  const availability = useAvailability({ productId });
  const product = products.data?.items?.find((item) => item.id === productId);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1" fontWeight={800}>Product availability</Typography>
          <Typography color="text.secondary">Check the latest reported stock status at registered shops.</Typography>
        </Box>
        <TextField
          select
          label="Choose a product"
          value={productId}
          onChange={(event) => setProductId(event.target.value)}
          disabled={products.isPending}
          sx={{ maxWidth: 520 }}
        >
          <MenuItem value="">Choose a product</MenuItem>
          {(products.data?.items ?? []).map((item) => (
            <MenuItem key={item.id} value={item.id}>{[item.brand, item.name, item.variant].filter(Boolean).join(" · ")}</MenuItem>
          ))}
        </TextField>
        {products.isError && <Alert severity="error">{products.error.message}</Alert>}
        {productId && availability.isError && <Alert severity="error">{availability.error.message}</Alert>}
        {productId && availability.isPending && <Typography color="text.secondary">Loading availability…</Typography>}
        {productId && availability.isSuccess && !availability.data.length && (
          <Alert severity="info">No active shop has reported availability for {product?.name ?? "this product"} yet.</Alert>
        )}
        {availability.data?.length > 0 && (
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" } }}>
            {availability.data.map((item) => <AvailabilityCard key={item.id} item={item} />)}
          </Box>
        )}
      </Stack>
    </Container>
  );
}

function AvailabilityCard({ item }) {
  const status = STATUS_OPTIONS.find((option) => option.value === item.status);
  return (
    <Paper variant="outlined" sx={{ p: 2.5 }}>
      <Stack spacing={1}>
        <Typography variant="h6" fontWeight={700}>{item.shop?.name ?? "Registered shop"}</Typography>
        <Typography color="text.secondary">{item.shop?.location}</Typography>
        <Typography sx={{ color: status?.color ?? "text.secondary", fontWeight: 700 }}>
          {statusLabel(item.status)}
        </Typography>
        {item.stockQuantity != null && <Typography variant="body2">Reported quantity: {item.status === "out_of_stock" ? 0 : item.stockQuantity}</Typography>}
        <Typography variant="caption" color="text.secondary">
          {item.lastUpdatedAt ? `Updated ${new Date(item.lastUpdatedAt).toLocaleString()}` : "No update time recorded"}
        </Typography>
      </Stack>
    </Paper>
  );
}

function ManageAvailability() {
  const [shopId, setShopId] = useState("");
  const managed = useManageAvailability({ shopId });
  const update = useUpdateAvailability();
  const shops = useMemo(() => {
    const byId = new Map();
    (managed.data ?? []).forEach((item) => byId.set(item.shop?.id, item.shop));
    return [...byId.values()].filter(Boolean);
  }, [managed.data]);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1" fontWeight={800}>Manage availability</Typography>
          <Typography color="text.secondary">Update stock status for the products associated with your registered shops.</Typography>
        </Box>
        <TextField select label="Shop filter" value={shopId} onChange={(event) => setShopId(event.target.value)} sx={{ maxWidth: 520 }}>
          <MenuItem value="">All my shops</MenuItem>
          {shops.map((shop) => <MenuItem key={shop.id} value={shop.id}>{shop.name} · {shop.location}</MenuItem>)}
        </TextField>
        {managed.isError && <Alert severity="error">{managed.error.message}</Alert>}
        {update.isError && <Alert severity="error">{update.error.message}</Alert>}
        {managed.isPending && <Typography color="text.secondary">Loading stock records…</Typography>}
        {managed.isSuccess && !managed.data.length && <Alert severity="info">No active shop-product associations are available to manage.</Alert>}
        {managed.data?.length > 0 && (
          <Box sx={{ display: "grid", gap: 2 }}>
            {managed.data.map((item) => <ManageAvailabilityRow key={item.id} item={item} update={update} />)}
          </Box>
        )}
      </Stack>
    </Container>
  );
}

function ManageAvailabilityRow({ item, update }) {
  const [status, setStatus] = useState(item.status ?? "");
  const [draftQuantity, setStockQuantity] = useState(item.status === "out_of_stock" ? "" : item.stockQuantity ?? "");
  const stockQuantity = status === "out_of_stock" ? 0 : draftQuantity;
  const invalid = stockQuantity !== "" && (!Number.isInteger(Number(stockQuantity)) ||
    Number(stockQuantity) > 2147483647 || (status !== "out_of_stock" && Number(stockQuantity) < 1));
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
        <Box sx={{ flex: 1 }}>
          <Typography fontWeight={700}>{item.product?.name ?? "Product"}</Typography>
          <Typography variant="body2" color="text.secondary">{item.shop?.name ?? "Shop"} · {[item.product?.brand, item.product?.variant].filter(Boolean).join(" · ")}</Typography>
          <Typography variant="caption" color="text.secondary">
            {item.lastUpdatedAt ? `Last updated ${new Date(item.lastUpdatedAt).toLocaleString()}` : "Not updated yet"}
          </Typography>
        </Box>
        <Select size="small" displayEmpty value={status} onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 170 }} aria-label={`Availability for ${item.product?.name ?? "product"}`}>
          <MenuItem value="">Choose status</MenuItem>
          {STATUS_OPTIONS.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
        </Select>
        <TextField size="small" label="Quantity" type="number" value={stockQuantity}
          disabled={status === "out_of_stock" || update.isPending}
          error={invalid} helperText={invalid ? "Enter a whole number from 1 to 2147483647 or leave blank." : ""}
          onChange={(event) => setStockQuantity(event.target.value)} inputProps={{ min: 1, step: 1 }} sx={{ width: 120 }} />
        <Button
          variant="contained"
          disabled={!status || invalid || update.isPending}
          onClick={() => update.mutate({ id: item.id, status, stockQuantity: stockQuantity === "" ? null : Number(stockQuantity) })}
        >
          {update.isPending ? "Saving…" : "Save"}
        </Button>
      </Stack>
    </Paper>
  );
}
