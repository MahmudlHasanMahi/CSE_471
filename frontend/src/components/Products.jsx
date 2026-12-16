import { useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  InputBase,
  MenuItem,
  Select,
  Skeleton,
  Typography,
} from "@mui/material";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { useCategories, useGetProducts, useProductList } from "../api/product.api";
import ProductCard from "./products/ProductCard";
import ProductFilters, { PRICE_MIN, PRICE_MAX } from "./products/ProductFilters";
import { designColors } from "./products/format";

const PAGE_SIZE = 9;
const SORT_LABELS = {
  name: "Recommended",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  newest: "Newest",
};

const muted = { fontSize: 12, lineHeight: "17px", color: "text.secondary" };
const gridSx = {
  display: "grid",
  gap: "20px",
  gridTemplateColumns: {
    xs: "1fr",
    sm: "repeat(2, minmax(0, 1fr))",
    lg: "repeat(3, minmax(0, 1fr))",
  },
};

// First page, last page and a window of three around the current one.
function pageNumbers(page, totalPages) {
  const start = Math.max(1, Math.min(page - 1, totalPages - 2));
  const wanted = [1, start, start + 1, start + 2, totalPages];
  const pages = [...new Set(wanted)].filter((n) => n >= 1 && n <= totalPages);
  return pages.flatMap((n, i) => (i && n - pages[i - 1] > 1 ? [`gap-${n}`, n] : [n]));
}

function Pagination({ page, totalPages, onPage }) {
  const button = (label, target, { current = false, disabled = false, wide = false } = {}) => (
    <Button
      key={label}
      onClick={() => onPage(target)}
      disabled={disabled}
      aria-current={current ? "page" : undefined}
      variant={current ? "contained" : "outlined"}
      sx={{
        minWidth: wide ? 78 : 34,
        width: wide ? 78 : 34,
        height: 36,
        p: 0,
        borderRadius: "6px",
        fontSize: 12,
        fontWeight: 500,
        ...(!current && {
          bgcolor: "background.paper",
          borderColor: "divider",
          color: "text.secondary",
        }),
      }}
    >
      {label}
    </Button>
  );

  return (
    <Box component="nav" aria-label="Pagination" sx={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
      {button("Previous", page - 1, { wide: true, disabled: page <= 1 })}
      {pageNumbers(page, totalPages).map((n) =>
        typeof n === "number" ? (
          button(n, n, { current: n === page })
        ) : (
          <Box key={n} component="span" sx={{ ...muted, width: 34, display: "grid", placeItems: "center" }}>
            …
          </Box>
        ),
      )}
      {button("Next", page + 1, { wide: true, disabled: page >= totalPages })}
    </Box>
  );
}

const Products = () => {
  // Filters live in the URL, so a filtered view survives reload and Back.
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") ?? "";
  const categoryId = searchParams.get("categoryId") ?? "";
  const sortParam = searchParams.get("sort");
  const sort = Object.hasOwn(SORT_LABELS, sortParam) ? sortParam : "name";
  const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);
  const minPrice = Number(searchParams.get("minPrice")) || PRICE_MIN;
  const maxPrice = Number(searchParams.get("maxPrice") ?? PRICE_MAX);

  // Changing any filter returns to page 1.
  const update = (changes) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("page");
      Object.entries(changes).forEach(([key, value]) => {
        if (value === "" || value == null) next.delete(key);
        else next.set(key, value);
      });
      return next;
    });

  // Searching is two steps: search-by-tag finds the matching ids, then the list
  // is limited to those ids (so the other filters, sort and paging still apply).
  const tagSearch = useGetProducts(search);
  const tagReady = !!search && tagSearch.isSuccess && !tagSearch.isPlaceholderData;
  const matchIds = tagReady ? tagSearch.data.results.map((r) => r.id) : [];
  const noMatches = tagReady && matchIds.length === 0;

  const products = useProductList(
    {
      page,
      limit: PAGE_SIZE,
      sort,
      ids: matchIds.join(",") || undefined,
      categoryId: categoryId || undefined,
      minPrice: minPrice > PRICE_MIN ? minPrice : undefined,
      // the slider's top end means "no upper limit"
      maxPrice: maxPrice < PRICE_MAX ? maxPrice : undefined,
    },
    // with a search, wait for its ids (and skip the list when nothing matched)
    { enabled: !search || (tagReady && !noMatches) },
  );
  const categories = useCategories();

  const items = noMatches ? [] : (products.data?.items ?? []);
  const total = noMatches ? 0 : (products.data?.total ?? 0);
  const totalPages = noMatches ? 0 : (products.data?.totalPages ?? 0);
  const failed = search && tagSearch.isError ? tagSearch : products.isError ? products : null;
  const loading =
    items.length === 0 &&
    (products.isLoading ||
      (!!search && (tagSearch.isLoading || tagSearch.isPlaceholderData)));
  const dimmed = products.isPlaceholderData || (!!search && tagSearch.isPlaceholderData);
  const categoryList = categories.data?.items ?? [];
  const title = categoryList.find((c) => c.id === categoryId)?.name ?? "All products";
  const first = (page - 1) * PAGE_SIZE + 1;

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>

      <Box sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, md: "40px" }, pt: "36px", pb: "40px" }}>
        <Typography sx={muted}>Home&nbsp;&nbsp;/&nbsp;&nbsp;Products</Typography>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
            mt: "14px",
          }}
        >
          <Box>
            <Typography component="h1" sx={{ fontSize: 32, fontWeight: 600, lineHeight: "45px" }}>
              Everyday essentials. Better prices.
            </Typography>
            <Typography sx={{ mt: "9px", fontSize: 14, lineHeight: "20px", color: "text.secondary" }}>
              Compare grocery prices across shops and bazaars. Find more value in every basket.
            </Typography>
          </Box>
          <Button
            startIcon={<LocationOnOutlinedIcon />}
            sx={{
              width: 182,
              height: 32,
              borderRadius: "16px",
              bgcolor: designColors.mapTint,
              fontSize: 11,
              fontWeight: 500,
              "&:hover": { bgcolor: designColors.mapTint },
              "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: 14 },
            }}
          >
            Check Map
          </Button>
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "224px minmax(0, 1fr)" },
            gap: "32px",
            mt: "32px",
          }}
        >
          <ProductFilters
            categories={categoryList}
            total={categories.data?.total}
            categoryId={categoryId}
            minPrice={minPrice}
            maxPrice={maxPrice}
            onCategory={(id) => update({ categoryId: id })}
            onPrice={([low, high]) =>
              update({
                minPrice: low > PRICE_MIN ? low : "",
                maxPrice: high < PRICE_MAX ? high : "",
              })
            }
            onReset={() => update({ minPrice: "", maxPrice: "" })}
          />

          <Box component="main">
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px", mb: "20px" }}>
              <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600, lineHeight: "25px" }}>
                {title}
              </Typography>
              {(products.data || noMatches) && <Typography sx={muted}>{total} products</Typography>}
              {search && <Chip size="small" label={`“${search}”`} onDelete={() => update({ search: "" })} />}
              <Select
                value={sort}
                onChange={(e) => update({ sort: e.target.value })}
                input={<InputBase />}
                IconComponent={KeyboardArrowDownIcon}
                inputProps={{ "aria-label": "Sort products" }}
                renderValue={(value) => (
                  <>
                    <Box component="span" sx={{ color: "text.secondary", mr: "7px" }}>
                      Sort:
                    </Box>
                    <Box component="span" sx={{ fontWeight: 500 }}>
                      {SORT_LABELS[value]}
                    </Box>
                  </>
                )}
                sx={{
                  ml: "auto",
                  width: 205,
                  height: 40,
                  px: "12px",
                  fontSize: 12,
                  bgcolor: "background.paper",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: "7px",
                  "& .MuiSelect-icon": { fontSize: 16, top: "calc(50% - 8px)", right: 12 },
                }}
              >
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value} sx={{ fontSize: 13 }}>
                    {label}
                  </MenuItem>
                ))}
              </Select>
            </Box>

            {failed && (
              <Alert
                severity="error"
                sx={{ mb: "20px" }}
                action={<Button onClick={() => failed.refetch()}>Retry</Button>}
              >
                {failed.error.message}
              </Alert>
            )}

            {loading && (
              <Box sx={gridSx}>
                {Array.from({ length: PAGE_SIZE }, (_, i) => (
                  <Skeleton key={i} variant="rounded" height={342} />
                ))}
              </Box>
            )}

            {items.length > 0 && (
              <Box sx={{ ...gridSx, opacity: dimmed ? 0.6 : 1 }}>
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </Box>
            )}

            {(products.data || noMatches) && items.length === 0 && (
              <Typography sx={{ py: 8, textAlign: "center", color: "text.secondary" }}>
                No products match these filters.
              </Typography>
            )}

            {items.length > 0 && (
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 2,
                  mt: "30px",
                }}
              >
                <Typography sx={muted}>
                  Showing {first}–{first + items.length - 1} of {total} products
                </Typography>
                <Pagination page={page} totalPages={totalPages} onPage={(n) => update({ page: n })} />
              </Box>
            )}

            <Typography sx={{ mt: "27px", fontSize: 11, color: "text.secondary" }}>
              Illustrative prices for this template. Actual prices and availability may vary by shop.
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default Products;
