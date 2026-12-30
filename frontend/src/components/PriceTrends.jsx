import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { colors } from "../../theme";
import { designColors } from "./products/format";
import {
  useGetProducts,
  useProductList,
  useProductPriceHistory,
} from "../api/product.api";

// ============================================================================
// 1. DESIGN TOKENS & CONSTANTS
// ============================================================================

// Mirrors theme.js so this page matches the rest of the app.
const COLORS = {
  bg: colors.bg,
  surface: colors.surface,
  border: colors.hairline,
  inputBorder: colors.border,
  plum: colors.plum,
  plumHover: colors.plumDark,
  plumSoft: colors.blush,
  yellow: colors.yellow,
  yellowSoft: "#FEF9EC",
  yellowText: "#7A5B0A",
  text: colors.plum,
  muted: colors.plumSoft,
  green: designColors.inStockText,
  greenBg: designColors.inStockBg,
  rose: designColors.outText,
  roseBg: designColors.outBg,
};

const PERIODS = [
  { key: "30D", label: "30D", days: 30, bucketDays: 3 },
  { key: "90D", label: "90D", days: 90, bucketDays: 7 },
  { key: "6M", label: "6M", days: 180, bucketDays: 14 },
  { key: "1Y", label: "1Y", days: 365, bucketDays: 30 },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_PRODUCT_QUERY = { page: 1, limit: 25, sort: "name" };

const cardSx = {
  bgcolor: COLORS.surface,
  border: `1px solid ${COLORS.border}`,
  borderRadius: "10px",
};

const tabular = { fontVariantNumeric: "tabular-nums" };

const parseDateOnly = (value) =>
  value ? new Date(`${String(value).slice(0, 10)}T00:00:00Z`) : null;

const productLabel = (option) => {
  if (!option) return "";
  if (option.label) return option.label;
  const base = option.brand ? `${option.name} · ${option.brand}` : option.name;
  return option.unit ? `${base} (${option.unit})` : base;
};

function useDebounced(value, delay = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function ProductPicker({ value, onChange }) {
  const [input, setInput] = useState("");
  const searchText = useDebounced(input.trim());
  const catalog = useProductList(DEFAULT_PRODUCT_QUERY, {
    enabled: !searchText,
  });
  const suggestions = useGetProducts(searchText);
  const query = searchText ? suggestions : catalog;
  const loading = query.isFetching;
  const results = searchText
    ? (suggestions.data?.results ?? []).map((result) => ({
        id: result.id,
        name: result.label,
        label: result.label,
      }))
    : (catalog.data?.items ?? []);
  const options =
    value && !results.some((item) => item.id === value.id)
      ? [value, ...results]
      : results;

  return (
    <Autocomplete
      size="small"
      options={options}
      value={value}
      onChange={(_, product) => {
        onChange(product);
        setInput("");
      }}
      onInputChange={(_, nextInput, reason) => {
        if (reason === "input") setInput(nextInput);
        else if (reason === "clear" || reason === "blur") setInput("");
      }}
      getOptionKey={(item) => item.id}
      getOptionLabel={productLabel}
      isOptionEqualToValue={(option, product) => option.id === product.id}
      filterOptions={(items) => items}
      disableClearable
      loading={loading}
      noOptionsText={
        query.isError
          ? "Unable to load products"
          : searchText
            ? "No matching products"
            : "No products in the catalog"
      }
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Search products"
          slotProps={{
            ...params.slotProps,
            htmlInput: {
              ...params.slotProps.htmlInput,
              "aria-label": "Product",
            },
          }}
        />
      )}
      sx={{
        width: "100%",
        "& .MuiOutlinedInput-root": {
          minHeight: 42,
          fontSize: 13,
          borderRadius: "6px",
          bgcolor: COLORS.surface,
        },
      }}
    />
  );
}

const taka = (n) => `৳${Number(n).toFixed(2)}`;
const formatShortDate = (d) =>
  d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const formatFullDate = (d) =>
  d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

// Shared styles for the segmented toggles (time period / chart type)
const toggleGroupSx = {
  display: "inline-flex",
  borderRadius: "8px",
  p: "4px",
  bgcolor: COLORS.plumSoft,
};

const toggleButtonSx = (active, fontSize = 12.5) => ({
  minWidth: 0,
  px: "14px",
  py: "6px",
  borderRadius: "6px",
  fontSize,
  fontWeight: active ? 600 : 500,
  color: active ? COLORS.plum : COLORS.muted,
  bgcolor: active ? COLORS.surface : "transparent",
  boxShadow: active ? "0 1px 2px rgba(94,39,80,0.1)" : "none",
  textTransform: "none",
  "&:hover": {
    bgcolor: active ? COLORS.surface : "rgba(94,39,80,0.06)",
  },
});

// ============================================================================
// 2. MAIN COMPONENT
// ============================================================================

export default function PriceTrends() {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [periodKey, setPeriodKey] = useState("90D");
  const [chartView, setChartView] = useState("line"); // "line" | "bar"
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const catalog = useProductList(DEFAULT_PRODUCT_QUERY);
  const product =
    selectedProduct ?? catalog.data?.items?.[0] ?? null;

  const fallbackPeriod =
    PERIODS.find((p) => p.key === periodKey) ?? PERIODS[1];
  const history = useProductPriceHistory(product?.id, periodKey);
  const period = history.data?.period ?? fallbackPeriod;
  const periodLabel =
    PERIODS.find((p) => p.key === (history.data?.period?.key ?? periodKey))
      ?.label ?? periodKey;

  const records = useMemo(() => {
    const list = Array.isArray(history.data?.records)
      ? history.data.records
      : [];
    return list
      .map((record) => ({
        ...record,
        dateObj: parseDateOnly(record.date),
        price: Number(record.price),
      }))
      .filter(
        (record) =>
          record.dateObj &&
          !Number.isNaN(record.dateObj.getTime()) &&
          Number.isFinite(record.price),
      )
      .sort(
        (a, b) =>
          a.dateObj - b.dateObj || String(a.id).localeCompare(String(b.id)),
      );
  }, [history.data]);

  // Group purchase-post records into chart buckets (chronological)
  const chartPoints = useMemo(() => {
    const summary = history.data?.period;
    if (!records.length || !summary) return [];

    const { days, bucketDays, to } = summary;
    const toDate = parseDateOnly(to);
    if (!toDate || Number.isNaN(toDate.getTime())) return [];

    const numBuckets = Math.max(1, Math.ceil(days / bucketDays));
    const buckets = new Map();

    for (const record of records) {
      const daysAgo = Math.max(
        0,
        Math.round((toDate - record.dateObj) / DAY_MS),
      );
      const idx = Math.min(numBuckets - 1, Math.floor(daysAgo / bucketDays));
      if (!buckets.has(idx)) buckets.set(idx, []);
      buckets.get(idx).push(record);
    }

    const points = [];
    for (let i = numBuckets - 1; i >= 0; i--) {
      const slice = buckets.get(i);
      if (!slice?.length) continue;

      const avg = slice.reduce((sum, r) => sum + r.price, 0) / slice.length;
      const low = Math.min(...slice.map((r) => r.price));
      const high = Math.max(...slice.map((r) => r.price));
      const midDate = new Date(
        toDate.getTime() - (i + 0.5) * bucketDays * DAY_MS,
      );

      points.push({
        date: midDate,
        label: formatShortDate(midDate),
        avg,
        low,
        high,
        count: slice.length,
      });
    }
    return points;
  }, [records, history.data?.period]);

  const hasData = records.length > 0;

  // Summary KPIs
  const stats = useMemo(() => {
    if (!records.length) {
      return {
        latest: 0,
        periodAvg: 0,
        changeVal: 0,
        changePct: 0,
        low: 0,
        high: 0,
        trend: "No data",
      };
    }
    const prices = records.map((r) => r.price);
    const periodAvg = prices.reduce((s, p) => s + p, 0) / prices.length;
    const first = chartPoints[0]?.avg ?? prices[0];
    const latest =
      chartPoints[chartPoints.length - 1]?.avg ?? prices[prices.length - 1];
    const changeVal = latest - first;
    const changePct = first ? (changeVal / first) * 100 : 0;
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const trend =
      changePct > 1.5 ? "Rising" : changePct < -1.5 ? "Falling" : "Stable";

    return { latest, periodAvg, changeVal, changePct, low, high, trend };
  }, [records, chartPoints]);

  // Most recent 10 records for the table
  const recentRecords = useMemo(
    () => [...records].reverse().slice(0, 10),
    [records],
  );

  const productName =
    history.data?.product?.name ?? product?.name ?? "Product";
  const productUnit =
    history.data?.product?.unit ?? product?.unit ?? "";

  // Trend badge colors
  const trendBadgeStyle =
    stats.trend === "Rising"
      ? { backgroundColor: COLORS.roseBg, color: COLORS.rose }
      : stats.trend === "Falling"
        ? { backgroundColor: COLORS.greenBg, color: COLORS.green }
        : stats.trend === "Stable"
          ? { backgroundColor: COLORS.yellowSoft, color: COLORS.yellowText }
          : { backgroundColor: COLORS.plumSoft, color: COLORS.plum };

  // SVG chart geometry
  const W = 760;
  const H = 290;
  const PAD = { top: 24, right: 20, bottom: 38, left: 56 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const minVal = Math.min(
    ...chartPoints.map((p) => p.low),
    stats.periodAvg,
  );
  const maxVal = Math.max(
    ...chartPoints.map((p) => p.high),
    stats.periodAvg,
  );
  const span = Math.max(4, maxVal - minVal);
  const yMin = Math.max(0, Math.floor(minVal - span * 0.14));
  const yMax = Math.ceil(maxVal + span * 0.16);

  const yScale = (v) =>
    PAD.top + plotH - ((v - yMin) / (yMax - yMin || 1)) * plotH;
  const xScale = (i) =>
    chartPoints.length === 1
      ? PAD.left + plotW / 2
      : PAD.left + (i / (chartPoints.length - 1)) * plotW;

  const linePath = chartPoints
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xScale(i)} ${yScale(p.avg)}`)
    .join(" ");

  const areaPath =
    chartPoints.length > 0
      ? `${linePath} L ${xScale(chartPoints.length - 1)} ${PAD.top + plotH} L ${xScale(0)} ${PAD.top + plotH} Z`
      : "";

  const rangePolygon =
    chartPoints.length > 0
      ? [
          ...chartPoints.map((p, i) => `${xScale(i)},${yScale(p.high)}`),
          ...chartPoints.map((p, i) => `${xScale(i)},${yScale(p.low)}`).reverse(),
        ].join(" ")
      : "";

  const gridLines = [0, 1, 2, 3, 4].map((i) => yMin + ((yMax - yMin) / 4) * i);
  const xTickStep = Math.max(1, Math.ceil(chartPoints.length / 7));
  const hoveredPoint = hoveredIdx !== null ? chartPoints[hoveredIdx] : null;
  const changePositive = stats.changeVal > 0.01;
  const changeNegative = stats.changeVal < -0.01;
  const historyLoading = Boolean(product) && history.isLoading;

  return (
    <Box
      sx={{
        minHeight: "100vh",
        width: "100%",
        bgcolor: "background.default",
        color: "text.primary",
      }}
    >
      <Box
        component="main"
        sx={{
          mx: "auto",
          maxWidth: 1280,
          px: { xs: 2, md: "40px" },
          pt: "36px",
          pb: "40px",
        }}
      >
        {/* 1. PAGE HEADER */}
        <Box component="header" sx={{ mb: "28px" }}>
          <Typography
            sx={{ fontSize: 12, lineHeight: "17px", color: "text.secondary" }}
          >
            Home&nbsp;&nbsp;/&nbsp;&nbsp;Price Trends
          </Typography>
          <Typography
            component="h1"
            sx={{
              mt: "14px",
              fontSize: 32,
              fontWeight: 600,
              lineHeight: "45px",
              color: "primary.main",
            }}
          >
            Price Trends
          </Typography>
          <Typography
            sx={{
              mt: "9px",
              fontSize: 14,
              lineHeight: "20px",
              color: "text.secondary",
            }}
          >
            Select a product and time period to view prices from community
            purchase posts.
          </Typography>
        </Box>

        {/* 2. SIMPLE FILTER CARD (Product + Time Period ONLY) */}
        <Box
          component="section"
          aria-label="Filters"
          sx={{
            ...cardSx,
            p: { xs: 2, sm: 2.5 },
            mb: 2.5,
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { sm: "flex-end" },
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          {/* Product picker */}
          <Box sx={{ width: "100%", maxWidth: { sm: 360 } }}>
            <Typography
              component="span"
              sx={{
                display: "block",
                mb: 0.75,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: COLORS.muted,
              }}
            >
              Product
            </Typography>
            <ProductPicker
              value={product}
              onChange={(nextProduct) => {
                setSelectedProduct(nextProduct);
                setHoveredIdx(null);
              }}
            />
            {catalog.isError && (
              <Typography sx={{ mt: 0.75, fontSize: 12, color: COLORS.rose }}>
                {catalog.error.message}
              </Typography>
            )}
          </Box>

          {/* Time period segmented toggle */}
          <Box>
            <Typography
              component="span"
              sx={{
                display: "block",
                mb: 0.75,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: COLORS.muted,
              }}
            >
              Time Period
            </Typography>
            <Box
              role="group"
              aria-label="Select time period"
              sx={toggleGroupSx}
            >
              {PERIODS.map((p) => {
                const active = p.key === periodKey;
                return (
                  <Button
                    key={p.key}
                    type="button"
                    disableElevation
                    onClick={() => {
                      setPeriodKey(p.key);
                      setHoveredIdx(null);
                    }}
                    sx={toggleButtonSx(active)}
                  >
                    {p.label}
                  </Button>
                );
              })}
            </Box>
          </Box>
        </Box>

        {/* 3. FOUR KPI STAT CARDS */}
        <Box
          component="section"
          aria-label="Key price metrics"
          sx={{
            mb: 2.5,
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              lg: "repeat(4, minmax(0, 1fr))",
            },
            gap: 2,
          }}
        >
          {/* Latest Avg Price */}
          <Box
            sx={{
              ...cardSx,
              p: 2,
              borderLeft: `5px solid ${COLORS.plum}`,
            }}
          >
            <Typography
              sx={{
                ...tabular,
                fontSize: 24,
                fontWeight: 700,
                color: COLORS.plum,
              }}
            >
              {hasData ? taka(stats.latest) : "—"}
            </Typography>
            <Typography
              sx={{
                mt: 0.5,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: COLORS.muted,
              }}
            >
              Latest Avg Price
            </Typography>
          </Box>

          {/* Period Change */}
          <Box
            sx={{
              ...cardSx,
              p: 2,
              borderLeft: `5px solid ${
                !hasData
                  ? COLORS.border
                  : changePositive
                    ? COLORS.rose
                    : COLORS.green
              }`,
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "baseline",
                gap: 1,
              }}
            >
              <Typography
                component="span"
                sx={{
                  ...tabular,
                  fontSize: 24,
                  fontWeight: 700,
                  color: hasData
                    ? changePositive
                      ? COLORS.rose
                      : COLORS.green
                    : COLORS.muted,
                }}
              >
                {!hasData
                  ? "—"
                  : `${changePositive ? "+" : changeNegative ? "−" : ""}${taka(
                      Math.abs(stats.changeVal),
                    )}`}
              </Typography>
              {hasData && (
                <Box
                  component="span"
                  sx={{
                    ...tabular,
                    borderRadius: "999px",
                    px: 1,
                    py: "2px",
                    fontSize: 11,
                    fontWeight: 600,
                    bgcolor: changePositive ? COLORS.roseBg : COLORS.greenBg,
                    color: changePositive ? COLORS.rose : COLORS.green,
                  }}
                >
                  {stats.changePct > 0.05
                    ? "+"
                    : stats.changePct < -0.05
                      ? "−"
                      : ""}
                  {Math.abs(stats.changePct).toFixed(1)}%
                </Box>
              )}
            </Box>
            <Typography
              sx={{
                mt: 0.5,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: COLORS.muted,
              }}
            >
              Period Change ({periodLabel})
            </Typography>
          </Box>

          {/* Lowest Price */}
          <Box
            sx={{
              ...cardSx,
              p: 2,
              borderLeft: `5px solid ${COLORS.green}`,
            }}
          >
            <Typography
              sx={{
                ...tabular,
                fontSize: 24,
                fontWeight: 700,
                color: COLORS.plum,
              }}
            >
              {hasData ? taka(stats.low) : "—"}
            </Typography>
            <Typography
              sx={{
                mt: 0.5,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: COLORS.muted,
              }}
            >
              Lowest Price
            </Typography>
          </Box>

          {/* Highest Price */}
          <Box
            sx={{
              ...cardSx,
              p: 2,
              borderLeft: `5px solid ${COLORS.yellow}`,
            }}
          >
            <Typography
              sx={{
                ...tabular,
                fontSize: 24,
                fontWeight: 700,
                color: COLORS.plum,
              }}
            >
              {hasData ? taka(stats.high) : "—"}
            </Typography>
            <Typography
              sx={{
                mt: 0.5,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: COLORS.muted,
              }}
            >
              Highest Price
            </Typography>
          </Box>
        </Box>

        {/* 4. MAIN PRICE TREND CHART CARD */}
        <Box
          component="section"
          aria-label="Price trend chart"
          sx={{ ...cardSx, p: 2.5, mb: 2.5 }}
        >
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 1.5,
            }}
          >
            <Box>
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 1.25,
                }}
              >
                <Typography
                  component="h2"
                  sx={{ fontSize: 18, fontWeight: 600, color: COLORS.plum }}
                >
                  {productName}
                  {productUnit ? ` (${productUnit})` : ""}
                </Typography>
                {hasData && (
                  <Box
                    component="span"
                    sx={{
                      borderRadius: "999px",
                      px: 1.25,
                      py: "2px",
                      fontSize: 11,
                      fontWeight: 600,
                      ...trendBadgeStyle,
                    }}
                  >
                    {stats.trend}
                  </Box>
                )}
              </Box>
              <Typography
                sx={{
                  ...tabular,
                  mt: 0.5,
                  fontSize: 12.5,
                  color: COLORS.muted,
                }}
              >
                {hasData ? (
                  <>
                    Period average:{" "}
                    <Box
                      component="strong"
                      sx={{ color: COLORS.text, fontWeight: 700 }}
                    >
                      {taka(stats.periodAvg)}
                    </Box>{" "}
                    · {records.length} purchase{" "}
                    {records.length === 1 ? "record" : "records"} over the last{" "}
                    {period.days} days
                  </>
                ) : historyLoading ? (
                  "Loading purchase history…"
                ) : (
                  "No purchase records in the selected period."
                )}
              </Typography>
            </Box>

            {/* Line / Bar segmented toggle */}
            <Box role="group" aria-label="Chart type" sx={toggleGroupSx}>
              {[
                { key: "line", label: "Line" },
                { key: "bar", label: "Bar" },
              ].map((v) => {
                const active = chartView === v.key;
                return (
                  <Button
                    key={v.key}
                    type="button"
                    disableElevation
                    onClick={() => {
                      setChartView(v.key);
                      setHoveredIdx(null);
                    }}
                    sx={toggleButtonSx(active, 12)}
                  >
                    {v.label}
                  </Button>
                );
              })}
            </Box>
          </Box>

          {catalog.isError && !product ? (
            <Alert
              severity="error"
              action={
                <Button onClick={() => catalog.refetch()}>Retry</Button>
              }
              sx={{ mt: 2.5 }}
            >
              {catalog.error.message}
            </Alert>
          ) : historyLoading ? (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1.5,
                py: 8,
              }}
            >
              <CircularProgress size={22} />
              <Typography sx={{ fontSize: 13, color: COLORS.muted }}>
                Loading price history…
              </Typography>
            </Box>
          ) : history.isError ? (
            <Alert
              severity="error"
              action={
                <Button onClick={() => history.refetch()}>Retry</Button>
              }
              sx={{ mt: 2.5 }}
            >
              {history.error.message}
            </Alert>
          ) : !product ? (
            <Box sx={{ py: 7, textAlign: "center" }}>
              <Typography sx={{ fontSize: 14, color: COLORS.muted }}>
                Select a product to view its price history.
              </Typography>
            </Box>
          ) : !hasData ? (
            <Box sx={{ py: 7, textAlign: "center" }}>
              <Typography sx={{ fontSize: 14, color: COLORS.muted }}>
                No community purchase posts for this product in the selected
                period yet.
              </Typography>
            </Box>
          ) : (
          <>
          {/* Responsive inline SVG chart */}
          <Box
            sx={{
              position: "relative",
              mt: 2.5,
              width: "100%",
              userSelect: "none",
            }}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <svg
              viewBox={`0 0 ${W} ${H}`}
              style={{
                display: "block",
                width: "100%",
                height: "auto",
                overflow: "visible",
              }}
              role="img"
              aria-label={`${productName} price trend chart`}
            >
              <defs>
                <linearGradient id="plumAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor={COLORS.plum}
                    stopOpacity="0.16"
                  />
                  <stop
                    offset="100%"
                    stopColor={COLORS.plum}
                    stopOpacity="0.01"
                  />
                </linearGradient>
              </defs>

              {/* Horizontal gridlines + Y-axis labels */}
              {gridLines.map((val, idx) => {
                const y = yScale(val);
                return (
                  <g key={idx}>
                    <line
                      x1={PAD.left}
                      y1={y}
                      x2={W - PAD.right}
                      y2={y}
                      stroke={COLORS.border}
                      strokeDasharray="4 4"
                    />
                    <text
                      x={PAD.left - 10}
                      y={y + 4}
                      textAnchor="end"
                      fill={COLORS.muted}
                      fontSize="11"
                      style={tabular}
                    >
                      ৳{Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* X-axis date labels */}
              {chartPoints.map((p, i) => {
                if (i % xTickStep !== 0 && i !== chartPoints.length - 1)
                  return null;
                const x =
                  chartView === "bar"
                    ? PAD.left + ((i + 0.5) / chartPoints.length) * plotW
                    : xScale(i);
                return (
                  <text
                    key={i}
                    x={x}
                    y={H - 12}
                    textAnchor="middle"
                    fill={COLORS.muted}
                    fontSize="11"
                  >
                    {p.label}
                  </text>
                );
              })}

              {/* Dashed period average reference line */}
              <g>
                <line
                  x1={PAD.left}
                  y1={yScale(stats.periodAvg)}
                  x2={W - PAD.right}
                  y2={yScale(stats.periodAvg)}
                  stroke={COLORS.yellow}
                  strokeWidth="1.75"
                  strokeDasharray="6 4"
                />
                <text
                  x={W - PAD.right - 2}
                  y={yScale(stats.periodAvg) - 6}
                  textAnchor="end"
                  fill={COLORS.yellowText}
                  fontSize="10.5"
                  fontWeight="600"
                  style={tabular}
                >
                  Avg {taka(stats.periodAvg)}
                </text>
              </g>

              {/* LINE VIEW */}
              {chartView === "line" && (
                <>
                  {/* Soft min-max range band */}
                  <polygon
                    points={rangePolygon}
                    fill="rgba(94, 39, 80, 0.08)"
                  />
                  {/* Subtle area fill */}
                  <path d={areaPath} fill="url(#plumAreaGrad)" />
                  {/* Main line path */}
                  <path
                    d={linePath}
                    fill="none"
                    stroke={COLORS.plum}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Hover vertical guide */}
                  {hoveredIdx !== null && (
                    <line
                      x1={xScale(hoveredIdx)}
                      y1={PAD.top}
                      x2={xScale(hoveredIdx)}
                      y2={PAD.top + plotH}
                      stroke={COLORS.plum}
                      strokeOpacity="0.3"
                      strokeDasharray="3 3"
                    />
                  )}
                  {/* Interactive dots */}
                  {chartPoints.map((p, i) => {
                    const cx = xScale(i);
                    const cy = yScale(p.avg);
                    const active = hoveredIdx === i;
                    return (
                      <g key={i} onMouseEnter={() => setHoveredIdx(i)}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={active ? 6 : 3.5}
                          fill={COLORS.surface}
                          stroke={COLORS.plum}
                          strokeWidth={active ? 2.5 : 2}
                          style={{ transition: "r 0.12s ease" }}
                        />
                        <rect
                          x={cx - Math.max(14, plotW / chartPoints.length / 2)}
                          y={PAD.top}
                          width={Math.max(28, plotW / chartPoints.length)}
                          height={plotH}
                          fill="transparent"
                          style={{ cursor: "crosshair" }}
                        />
                      </g>
                    );
                  })}
                </>
              )}

              {/* BAR VIEW */}
              {chartView === "bar" &&
                chartPoints.map((p, i) => {
                  const slotW = plotW / chartPoints.length;
                  const barW = Math.min(36, Math.max(10, slotW * 0.62));
                  const cx = PAD.left + (i + 0.5) * slotW;
                  const yTop = yScale(p.avg);
                  const barH = Math.max(3, PAD.top + plotH - yTop);
                  const active = hoveredIdx === i;

                  return (
                    <g
                      key={i}
                      onMouseEnter={() => setHoveredIdx(i)}
                      style={{ cursor: "pointer" }}
                    >
                      <rect
                        x={cx - barW / 2}
                        y={yTop}
                        width={barW}
                        height={barH}
                        rx="5"
                        fill={active ? COLORS.plumHover : COLORS.plum}
                        opacity={hoveredIdx === null || active ? 0.92 : 0.45}
                        style={{ transition: "opacity 0.12s ease" }}
                      />
                      <rect
                        x={cx - slotW / 2}
                        y={PAD.top}
                        width={slotW}
                        height={plotH}
                        fill="transparent"
                      />
                    </g>
                  );
                })}
            </svg>

            {/* Floating Hover Tooltip */}
            {hoveredPoint && hoveredIdx !== null && (
              <Box
                sx={{
                  pointerEvents: "none",
                  position: "absolute",
                  top: 8,
                  zIndex: 10,
                  minWidth: 185,
                  borderRadius: "8px",
                  border: `1px solid ${COLORS.border}`,
                  bgcolor: COLORS.surface,
                  px: "14px",
                  py: "10px",
                  fontSize: 12,
                  boxShadow: "0 10px 24px rgba(94,39,80,0.14)",
                  left: hoveredIdx > chartPoints.length / 2 ? "16px" : "auto",
                  right: hoveredIdx <= chartPoints.length / 2 ? "16px" : "auto",
                }}
              >
                <Typography
                  sx={{ mb: 1.5, fontWeight: 600, color: COLORS.plum }}
                >
                  {formatFullDate(hoveredPoint.date)}
                </Typography>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Box component="span" sx={{ color: COLORS.muted }}>
                    Avg Price
                  </Box>
                  <Box
                    component="span"
                    sx={{ ...tabular, fontWeight: 700, color: COLORS.plum }}
                  >
                    {taka(hoveredPoint.avg)}
                  </Box>
                </Box>
                <Box
                  sx={{
                    mt: 0.5,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Box component="span" sx={{ color: COLORS.muted }}>
                    Low–High
                  </Box>
                  <Box component="span" sx={{ ...tabular, fontWeight: 500 }}>
                    {taka(hoveredPoint.low)} – {taka(hoveredPoint.high)}
                  </Box>
                </Box>
                <Box
                  sx={{
                    mt: 1.5,
                    pt: 1.5,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 2,
                    borderTop: `1px solid ${COLORS.border}`,
                  }}
                >
                  <Box component="span" sx={{ color: COLORS.muted }}>
                    Records
                  </Box>
                  <Box
                    component="span"
                    sx={{ ...tabular, fontWeight: 600, color: COLORS.green }}
                  >
                    {hoveredPoint.count}{" "}
                    {hoveredPoint.count === 1 ? "record" : "records"}
                  </Box>
                </Box>
              </Box>
            )}
          </Box>
          </>
          )}
        </Box>

        {/* 5. COMMUNITY PURCHASE RECORDS TABLE */}
        <Box
          component="section"
          aria-label="Community purchase records"
          sx={{ ...cardSx, overflow: "hidden" }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: `1px solid ${COLORS.border}`,
              px: 2.5,
              py: 2,
              gap: 2,
            }}
          >
            <Typography
              component="h2"
              sx={{ fontSize: 16, fontWeight: 600, color: COLORS.plum }}
            >
              Community Purchase Records
            </Typography>
            <Box
              component="span"
              sx={{
                ...tabular,
                flexShrink: 0,
                borderRadius: "999px",
                px: 1.25,
                py: "2px",
                fontSize: 11,
                fontWeight: 600,
                bgcolor: COLORS.plumSoft,
                color: COLORS.plum,
              }}
            >
              {recentRecords.length
                ? `Last ${recentRecords.length} ${
                    recentRecords.length === 1 ? "record" : "records"
                  }`
                : "No records"}
            </Box>
          </Box>

          <TableContainer sx={{ overflowX: "auto" }}>
            <Table
              aria-label="Community purchase records"
              sx={{ minWidth: 680, borderCollapse: "collapse" }}
            >
              <TableHead>
                <TableRow
                  sx={{
                    bgcolor: COLORS.bg,
                    borderBottom: `1px solid ${COLORS.border}`,
                  }}
                >
                  {[
                    { label: "Date", align: "left", px: "20px" },
                    { label: "Shop", align: "left", px: "16px" },
                    { label: "Package", align: "left", px: "16px" },
                    {
                      label: "Reported Price",
                      align: "right",
                      px: "16px",
                    },
                    {
                      label: "vs Period Avg",
                      align: "right",
                      px: "20px",
                    },
                  ].map((col) => (
                    <TableCell
                      key={col.label}
                      align={col.align}
                      sx={{
                        px: col.px,
                        py: 1.5,
                        fontSize: 11,
                        fontWeight: 600,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                        color: COLORS.muted,
                        borderBottom: "none",
                      }}
                    >
                      {col.label}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {historyLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      align="center"
                      sx={{
                        py: 3,
                        fontSize: 13,
                        color: COLORS.muted,
                        borderBottom: "none",
                      }}
                    >
                      Loading purchase records…
                    </TableCell>
                  </TableRow>
                ) : recentRecords.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      align="center"
                      sx={{
                        py: 3,
                        fontSize: 13,
                        color: COLORS.muted,
                        borderBottom: "none",
                      }}
                    >
                      {product
                        ? "No purchase posts have been recorded for this product in the selected period."
                        : "Select a product to see its community purchase records."}
                    </TableCell>
                  </TableRow>
                ) : (
                  recentRecords.map((rec) => {
                    const diff = rec.price - stats.periodAvg;
                    const isHigher = diff > 0.01;
                    const isLower = diff < -0.01;
                    const packageLabel =
                      Number(rec.packageQuantity) > 0
                        ? `${Number(rec.packageQuantity)} ${rec.packageUnit ?? ""}`.trim()
                        : productUnit || "—";
                    return (
                      <TableRow
                        key={rec.id}
                        sx={{
                          borderBottom: `1px solid ${COLORS.border}`,
                          "&:last-child td": { borderBottom: "none" },
                          "&:hover": { bgcolor: COLORS.bg },
                        }}
                      >
                        <TableCell
                          sx={{
                            ...tabular,
                            whiteSpace: "nowrap",
                            px: "20px",
                            py: 1.5,
                            color: COLORS.muted,
                            borderBottom: "none",
                          }}
                        >
                          {formatFullDate(rec.dateObj)}
                        </TableCell>
                        <TableCell
                          sx={{
                            px: "16px",
                            py: 1.5,
                            borderBottom: "none",
                          }}
                        >
                          <Box component="span" sx={{ fontWeight: 500 }}>
                            {rec.shop?.name ?? "Unknown shop"}
                          </Box>
                          {rec.shop?.location && (
                            <Typography
                              component="span"
                              sx={{
                                display: "block",
                                fontSize: 11.5,
                                color: COLORS.muted,
                              }}
                            >
                              {rec.shop.location}
                            </Typography>
                          )}
                        </TableCell>
                        <TableCell
                          sx={{
                            whiteSpace: "nowrap",
                            px: "16px",
                            py: 1.5,
                            borderBottom: "none",
                          }}
                        >
                          {packageLabel}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            ...tabular,
                            whiteSpace: "nowrap",
                            px: "16px",
                            py: 1.5,
                            fontWeight: 700,
                            color: COLORS.plum,
                            borderBottom: "none",
                          }}
                        >
                          {taka(rec.price)}
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{
                            ...tabular,
                            whiteSpace: "nowrap",
                            px: "20px",
                            py: 1.5,
                            fontWeight: 600,
                            color: isHigher
                              ? COLORS.rose
                              : isLower
                                ? COLORS.green
                                : COLORS.muted,
                            borderBottom: "none",
                          }}
                        >
                          {isHigher ? "+" : isLower ? "−" : ""}
                          {taka(Math.abs(diff))}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <Box
            sx={{
              borderTop: `1px solid ${COLORS.border}`,
              px: 2.5,
              py: 1.5,
              fontSize: 11.5,
              bgcolor: COLORS.bg,
              color: COLORS.muted,
            }}
          >
            Prices come from community purchase posts shared for this product.
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
