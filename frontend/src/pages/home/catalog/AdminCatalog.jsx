import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Container,
  Link,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import {
  useAdminProducts,
  useAdminShopProducts,
  useAdminShops,
  useCreateAdminProduct,
  useCreateAdminShop,
  useCreateAdminShopProduct,
  useDeactivateAdminShopProduct,
  useUpdateAdminProduct,
  useUpdateAdminShop,
  useDeactivateAdminProduct,
  useDeactivateAdminShop,
  useReactivateAdminProduct,
  useReactivateAdminShop,
} from "../../../api/catalog.api";
import { useCategories } from "../../../api/product.api";
import CatalogRecords from "./CatalogRecords";
import { CatalogCard, CatalogFilters, CatalogGrid, CatalogLoading, CatalogQueryError, CatalogStatusDialog } from "./CatalogUi";

export default function AdminCatalog() {
  const [tab, setTab] = useState("shops");
  const categories = useCategories();
  const shops = useAdminShops({ includeInactive: true });
  const products = useAdminProducts({ includeInactive: true });
  const associations = useAdminShopProducts({ includeInactive: true });
  const createShop = useCreateAdminShop();
  const updateShop = useUpdateAdminShop();
  const deactivateShop = useDeactivateAdminShop();
  const reactivateShop = useReactivateAdminShop();
  const createProduct = useCreateAdminProduct();
  const updateProduct = useUpdateAdminProduct();
  const deactivateProduct = useDeactivateAdminProduct();
  const reactivateProduct = useReactivateAdminProduct();

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", py: { xs: 2, md: 4 } }}>
      <Container maxWidth="lg">
        <Stack spacing={3}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }} justifyContent="space-between">
            <Box>
              <Link href="/home/" underline="hover" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                <ArrowBackIcon fontSize="small" /> Back to home
              </Link>
              <Typography component="h1" variant="h4" fontWeight={800}>Catalog management</Typography>
              <Typography color="text.secondary">Manage registered shops, products, and the shop-product catalog.</Typography>
            </Box>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <Button component="a" href="/seller/availability" variant="outlined">
                Seller availability
              </Button>
              <Button component="a" href="/community/availability" variant="outlined">
                Community availability
              </Button>
            </Stack>
          </Stack>

          <Paper variant="outlined" sx={{ overflow: "hidden" }}>
            <Tabs value={tab} onChange={(_, value) => setTab(value)} variant="scrollable" scrollButtons="auto" aria-label="Catalog sections">
              <Tab value="shops" label="Shops" />
              <Tab value="products" label="Products" />
              <Tab value="associations" label="Shop products" />
            </Tabs>
          </Paper>

          {tab === "shops" && (
            <CatalogRecords
              label="shop"
              query={shops}
              create={createShop}
              update={updateShop}
              deactivate={deactivateShop}
              reactivate={reactivateShop}
            />
          )}
          {tab === "products" && (
            <CatalogRecords
              label="product"
              query={products}
              categoryQuery={categories}
              create={createProduct}
              update={updateProduct}
              deactivate={deactivateProduct}
              reactivate={reactivateProduct}
            />
          )}
          {tab === "associations" && (
            <CatalogAssociations shops={shops} products={products} query={associations} />
          )}
        </Stack>
      </Container>
    </Box>
  );
}

function CatalogAssociations({ shops, products, query }) {
  const create = useCreateAdminShopProduct();
  const deactivate = useDeactivateAdminShopProduct();
  const [shopId, setShopId] = useState("");
  const [productId, setProductId] = useState("");
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [statusRecord, setStatusRecord] = useState(null);
  const [error, setError] = useState("");

  const shopItems = (shops.data ?? []).filter((shop) => shop.isActive);
  const productItems = (products.data ?? []).filter((product) => product.isActive);
  const records = (query.data ?? []).filter((record) => {
    const effectiveActive = record.isActive && record.shop?.isActive !== false && record.product?.isActive !== false;
    if (status !== "all" && effectiveActive !== (status === "active")) return false;
    const text = `${record.shop?.name ?? ""} ${record.product?.name ?? ""}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });

  async function associate(event) {
    event.preventDefault();
    setError("");
    if (!shopId || !productId) {
      setError("Choose both a shop and a product.");
      return;
    }
    try {
      await create.mutateAsync({ shopId, productId });
      setShopId("");
      setProductId("");
    } catch (cause) {
      setError(cause.message);
    }
  }

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h5" component="h2" fontWeight={700}>Shop products</Typography>
        <Typography color="text.secondary">Associate active registered products with the shops that sell them.</Typography>
      </Box>
      <Paper component="form" onSubmit={associate} variant="outlined" sx={{ p: 2 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "flex-end" }}>
          <TextField select fullWidth label="Shop" value={shopId} onChange={(event) => setShopId(event.target.value)}>
            {shopItems.map((shop) => <MenuItem key={shop.id} value={shop.id}>{shop.name} · {shop.location}</MenuItem>)}
          </TextField>
          <TextField select fullWidth label="Product" value={productId} onChange={(event) => setProductId(event.target.value)}>
            {productItems.map((product) => <MenuItem key={product.id} value={product.id}>{[product.brand, product.name, product.variant].filter(Boolean).join(" · ")}</MenuItem>)}
          </TextField>
          <Button type="submit" variant="contained" disabled={create.isPending} sx={{ minWidth: 150, height: 56 }}>
            {create.isPending ? "Saving…" : "Associate"}
          </Button>
        </Stack>
        {(error || create.isError) && <Alert severity="error" sx={{ mt: 2 }}>{error || create.error.message}</Alert>}
      </Paper>

      {query.isError && <CatalogQueryError query={query} />}
      <CatalogFilters search={search} onSearch={setSearch} status={status} onStatus={setStatus} />
      {query.isPending && <CatalogLoading />}
      {query.isSuccess && !records.length && <Typography color="text.secondary">No associations match these filters.</Typography>}
      {records.length > 0 && (
        <CatalogGrid>
          {records.map((record) => (
            <CatalogCard
              key={record.id}
              title={`${record.product?.name ?? "Product"} at ${record.shop?.name ?? "Shop"}`}
              details={[
                { label: "Shop", value: record.shop?.name ?? record.shopId },
                { label: "Product", value: record.product?.name ?? record.productId },
              ]}
              active={record.isActive && record.shop?.isActive !== false && record.product?.isActive !== false}
              onChangeStatus={() => setStatusRecord(record)}
            />
          ))}
        </CatalogGrid>
      )}
      {statusRecord && (
        <CatalogStatusDialog
          label="shop-product association"
          title={`${statusRecord.product?.name ?? "Product"} at ${statusRecord.shop?.name ?? "Shop"}`}
          active={statusRecord.isActive && statusRecord.shop?.isActive !== false && statusRecord.product?.isActive !== false}
          mutation={statusRecord.isActive && statusRecord.shop?.isActive !== false && statusRecord.product?.isActive !== false ? deactivate : create}
          value={statusRecord.isActive && statusRecord.shop?.isActive !== false && statusRecord.product?.isActive !== false ? statusRecord.id : { shopId: statusRecord.shopId, productId: statusRecord.productId }}
          onClose={() => { deactivate.reset(); create.reset(); setStatusRecord(null); }}
          onSuccess={() => { deactivate.reset(); create.reset(); setStatusRecord(null); }}
        />
      )}
    </Stack>
  );
}
