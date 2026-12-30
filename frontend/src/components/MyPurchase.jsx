import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  Divider,
  InputBase,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { colors } from "../../theme";
import { designColors } from "./products/format";
import { useMyPosts } from "../api/post.api";

// ============================================================================
// 1. DESIGN TOKENS & CONSTANTS
// ============================================================================

// Mirrors theme.js so this page matches the rest of the app.
const COLORS = {
  bg: colors.bg,
  surface: colors.surface,
  border: colors.hairline,
  inputBorder: colors.border,
  neutral: "#F7F1EC",
  track: colors.blush,
  plum: colors.plum,
  plumSoft: colors.plumSoft,
  plumTint: colors.blush,
  plumMuted: "#D8C7D1",
  yellow: colors.yellow,
  yellowDark: colors.yellowDark,
  slateBlue: "#1F5A8A",
  muted: colors.plumSoft,
  green: designColors.inStockText,
  greenBg: designColors.inStockBg,
  red: designColors.outText,
  redBg: designColors.outBg,
};

const SHOP_COLORS = [
  COLORS.plum,
  COLORS.slateBlue,
  COLORS.yellowDark,
  COLORS.green,
  COLORS.plumSoft,
  "#B05A7A",
];

const PERIODS = [
  {
    key: "30D",
    label: "30 Days",
    prevLabel: "vs previous 30 days",
    days: 30,
    buckets: 4,
  },
  {
    key: "3M",
    label: "3 Months",
    prevLabel: "vs previous 3 months",
    days: 90,
    buckets: 3,
  },
  {
    key: "6M",
    label: "6 Months",
    prevLabel: "vs previous 6 months",
    days: 180,
    buckets: 6,
  },
  {
    key: "12M",
    label: "1 Year",
    prevLabel: "vs previous year",
    days: 365,
    buckets: 6,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

const cardSx = {
  bgcolor: COLORS.surface,
  border: `1px solid ${COLORS.border}`,
  borderRadius: "10px",
};

const tabular = { fontVariantNumeric: "tabular-nums" };

const toggleGroupSx = {
  display: "inline-flex",
  flexWrap: "wrap",
  gap: "4px",
  p: "4px",
  borderRadius: "8px",
  bgcolor: COLORS.track,
};

const toggleButtonSx = (active) => ({
  minWidth: 0,
  px: "12px",
  py: "6px",
  borderRadius: "6px",
  fontSize: 12.5,
  fontWeight: active ? 600 : 500,
  color: active ? COLORS.plum : COLORS.muted,
  bgcolor: active ? COLORS.surface : "transparent",
  boxShadow: active ? "0 1px 2px rgba(94,39,80,0.12)" : "none",
  textTransform: "none",
  "&:hover": {
    bgcolor: active ? COLORS.surface : "rgba(94,39,80,0.06)",
  },
});

// ============================================================================
// 2. FORMATTING & DATA HELPERS
// ============================================================================

const taka = (n) =>
  `৳${Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const takaTick = (n) =>
  `৳${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const formatQty = (value) => {
  const n = Number(value || 0);
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
};

const parseDateOnly = (value) => {
  if (!value) return null;
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatDate = (d, options) =>
  d.toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
const month = (d) => formatDate(d, { month: "short" });
const formatFullDate = (d) =>
  formatDate(d, { day: "numeric", month: "short", year: "numeric" });
const formatRange = (start, end) =>
  `${formatDate(start, { day: "numeric", month: "short" })} – ${formatFullDate(end)}`;

const percent = (part, whole) => (whole > 0 ? (part / whole) * 100 : 0);

const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);

const signedTaka = (value) => {
  if (Math.abs(value) < 0.005) return taka(0);
  return `${value > 0 ? "+" : "−"}${taka(Math.abs(value))}`;
};

function normalizePosts(rawPosts, today) {
  if (!Array.isArray(rawPosts)) return [];

  return rawPosts
    .map((post) => {
      const dateObj =
        parseDateOnly(post.date) ?? parseDateOnly(post.createdAt);
      if (!dateObj) return null;

      const items = (Array.isArray(post.items) ? post.items : []).map(
        (item) => {
          const qty = Number(item.qty) || 0;
          const price = Number(item.price) || 0;
          const rawTotal =
            item.total !== undefined && item.total !== null
              ? Number(item.total)
              : NaN;
          const subtotal = Number.isFinite(rawTotal)
            ? rawTotal
            : qty * price;

          return {
            id: item.id,
            productKey: item.productId ?? `name:${item.name || ""}`,
            name: item.name || "Unnamed item",
            category: item.category || "Uncategorized",
            sizeValue: Number(item.sizeValue) || 0,
            sizeUnit: item.sizeUnit || "",
            qty,
            price,
            subtotal,
          };
        },
      );

      const computedTotal = items.reduce((total, item) => total + item.subtotal, 0);
      const rawTotal =
        post.total !== undefined && post.total !== null
          ? Number(post.total)
          : NaN;
      const total = Number.isFinite(rawTotal) ? rawTotal : computedTotal;
      const shopLocation = post.shop?.location ?? post.location ?? "";

      return {
        id: post.id,
        dateObj,
        daysAgo: Math.floor((today.getTime() - dateObj.getTime()) / DAY_MS),
        shopKey: post.shop?.id ?? `location:${shopLocation}`,
        shopName: post.shop?.name ?? post.location ?? "Unknown shop",
        shopLocation,
        notes: post.notes && post.notes !== "None" ? post.notes : "",
        total,
        items,
      };
    })
    .filter(Boolean)
    .sort(
      (a, b) =>
        b.dateObj - a.dateObj || String(b.id).localeCompare(String(a.id)),
    );
}

function MetricCard({ accent, children }) {
  return (
    <Box
      sx={{
        ...cardSx,
        p: 2,
        borderLeft: `4px solid ${accent}`,
        minWidth: 0,
      }}
    >
      {children}
    </Box>
  );
}

function itemSizeLabel(item) {
  if (item.sizeValue > 0) {
    return `${formatQty(item.sizeValue)} ${item.sizeUnit}`.trim();
  }
  return item.sizeUnit || "";
}

// ============================================================================
// 3. MAIN COMPONENT
// ============================================================================

export default function MyPurchase() {
  const makePostHref = "/community/make-post";

  const [today] = useState(() => {
    const now = new Date();
    return new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    );
  });

  const [periodKey, setPeriodKey] = useState("3M");
  const [chartView, setChartView] = useState("comparison"); // "comparison" | "trend"
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedShop, setSelectedShop] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const postsQuery = useMyPosts("desc");
  const allPurchases = useMemo(
    () => normalizePosts(postsQuery.data, today),
    [postsQuery.data, today],
  );

  const period = PERIODS.find((p) => p.key === periodKey) ?? PERIODS[1];
  const { days, buckets } = period;

  const dateAgo = (daysBack) =>
    new Date(today.getTime() - daysBack * DAY_MS);

  const currStart = dateAgo(days - 1);
  const currEnd = today;

  const records = useMemo(
    () => allPurchases.filter((r) => r.daysAgo >= 0 && r.daysAgo < days),
    [allPurchases, days],
  );
  const previousRecords = useMemo(
    () =>
      allPurchases.filter((r) => r.daysAgo >= days && r.daysAgo < days * 2),
    [allPurchases, days],
  );

  const totalCurrent = sum(records, "total");
  const totalPrevious = sum(previousRecords, "total");
  const diff = totalCurrent - totalPrevious;
  const hasPrevious = totalPrevious > 0;
  const diffPct = hasPrevious ? (diff / totalPrevious) * 100 : null;
  const isSpendLower = diff <= 0;

  const kpis = {
    totalCurrent,
    totalPrevious,
    diff,
    diffPct,
    avgPerPurchase: records.length ? totalCurrent / records.length : 0,
    tripCount: records.length,
  };

  const diffBadge =
    diffPct === null
      ? totalCurrent > 0
        ? "New"
        : "0.0%"
      : `${diffPct > 0 ? "+" : diffPct < 0 ? "−" : ""}${Math.abs(diffPct).toFixed(1)}%`;

  const trendText =
    Math.abs(diff) < 0.005
      ? "Same as previous period"
      : isSpendLower
        ? "Lower than previous period"
        : "Higher than previous period";

  // Product breakdown
  const productMap = new Map();
  records
    .flatMap((record) => record.items)
    .forEach((item) => {
      const entry = productMap.get(item.productKey) ?? {
        key: item.productKey,
        name: item.name,
        category: item.category,
        spent: 0,
        qty: 0,
        purchases: 0,
      };
      entry.spent += item.subtotal;
      entry.qty += item.qty;
      entry.purchases += 1;
      productMap.set(item.productKey, entry);
    });
  const productBreakdown = [...productMap.values()]
    .map((entry) => ({
      ...entry,
      share: percent(entry.spent, totalCurrent),
    }))
    .sort((a, b) => b.spent - a.spent);

  // Shop breakdown
  const shopMap = new Map();
  records.forEach((record) => {
    const entry = shopMap.get(record.shopKey) ?? {
      key: record.shopKey,
      name: record.shopName,
      location: record.shopLocation,
      spent: 0,
      visits: 0,
    };
    entry.spent += record.total;
    entry.visits += 1;
    shopMap.set(record.shopKey, entry);
  });
  const shopBreakdown = [...shopMap.values()]
    .map((entry) => ({
      ...entry,
      share: percent(entry.spent, totalCurrent),
    }))
    .sort((a, b) => b.spent - a.spent);

  const donutRadius = 46;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutSegments = shopBreakdown.map((shop, i) => {
    const dash = (shop.share / 100) * donutCircumference;
    const usedShare = shopBreakdown
      .slice(0, i)
      .reduce((total, prev) => total + prev.share, 0);
    const offset = -(usedShare / 100) * donutCircumference;
    return {
      ...shop,
      color: SHOP_COLORS[i % SHOP_COLORS.length],
      dash,
      offset,
    };
  });
  const topShop = donutSegments[0] ?? null;

  // Chart buckets, oldest first
  const bucketSize = days / buckets;
  const chartBuckets = Array.from({ length: buckets }, (_, i) => {
    const from = (buckets - 1 - i) * bucketSize;
    const to = (buckets - i) * bucketSize;
    const current = records.filter(
      (r) => r.daysAgo >= from && r.daysAgo < to,
    );
    const previous = previousRecords.filter(
      (r) => r.daysAgo >= days + from && r.daysAgo < days + to,
    );
    const currentSpend = sum(current, "total");
    const previousSpend = sum(previous, "total");
    const mid = dateAgo((from + to) / 2);

    let label = `Week ${i + 1}`;
    if (periodKey === "12M") {
      label = `${month(dateAgo(to))}–${month(dateAgo(from))}`;
    } else if (periodKey !== "30D") {
      label = formatDate(mid, { month: "short", year: "2-digit" });
    }

    const change = currentSpend - previousSpend;
    return {
      label,
      currentSpend,
      previousSpend,
      trips: current.length,
      diff: change,
      diffPct: percent(change, previousSpend),
    };
  });

  const hoveredBucket =
    hoveredIdx !== null ? chartBuckets[hoveredIdx] : null;

  // Chart geometry
  const W = 820;
  const H = 285;
  const PAD = { top: 24, right: 24, bottom: 38, left: 62 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const bottom = PAD.top + plotH;

  const values = chartBuckets.flatMap((b) =>
    chartView === "comparison"
      ? [b.currentSpend, b.previousSpend]
      : [b.currentSpend],
  );
  const yMax = Math.ceil((Math.max(1000, ...values) * 1.15) / 500) * 500;
  const yScale = (v) => bottom - (v / yMax) * plotH;
  const xLine = (i) => PAD.left + (i / (buckets - 1)) * plotW;
  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((r) => yMax * r);
  const avgBucketSpend = sum(chartBuckets, "currentSpend") / buckets;
  const trendLinePath = chartBuckets
    .map((b, i) => `${i ? "L" : "M"} ${xLine(i)} ${yScale(b.currentSpend)}`)
    .join(" ");
  const trendAreaPath = `${trendLinePath} L ${xLine(buckets - 1)} ${bottom} L ${xLine(0)} ${bottom} Z`;

  const hasChartData = records.length > 0 || previousRecords.length > 0;

  // Purchase history filters
  const query = searchQuery.trim().toLowerCase();
  const matches = (text) => String(text || "").toLowerCase().includes(query);
  const filteredHistory = records.filter(
    (r) =>
      (!selectedShop || r.shopKey === selectedShop) &&
      (!selectedProduct ||
        r.items.some((it) => it.productKey === selectedProduct)) &&
      (!query ||
        matches(r.shopName) ||
        matches(r.shopLocation) ||
        r.items.some((it) => matches(it.name))),
  );

  const selectedProductName =
    productBreakdown.find((p) => p.key === selectedProduct)?.name ??
    selectedProduct;
  const selectedShopName =
    shopBreakdown.find((s) => s.key === selectedShop)?.name ?? selectedShop;

  const toggleExpand = (id) =>
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const resetFilters = () => {
    setSelectedProduct(null);
    setSelectedShop(null);
  };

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
        {/* Page header and period switcher */}
        <Box
          component="header"
          sx={{
            mb: 3,
            display: "flex",
            flexDirection: { xs: "column", lg: "row" },
            alignItems: { lg: "flex-end" },
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Box>
            <Typography
              sx={{ fontSize: 12, lineHeight: "17px", color: "text.secondary" }}
            >
              Home&nbsp;&nbsp;/&nbsp;&nbsp;My Purchases
            </Typography>
            <Typography
              component="h1"
              sx={{
                mt: "14px",
                fontSize: { xs: 28, sm: 32 },
                fontWeight: 600,
                lineHeight: "45px",
                color: "primary.main",
              }}
            >
              Spending Summary
            </Typography>
            <Typography
              sx={{
                mt: "9px",
                fontSize: 14,
                lineHeight: "20px",
                color: "text.secondary",
              }}
            >
              Track your grocery expenses, top products, and shop habits.
            </Typography>
          </Box>

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: { xs: "flex-start", lg: "flex-end" },
            }}
          >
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
                      resetFilters();
                    }}
                    sx={toggleButtonSx(active)}
                  >
                    {p.label}
                  </Button>
                );
              })}
            </Box>
            <Typography
              sx={{
                ...tabular,
                mt: 0.75,
                fontSize: 12,
                color: "text.secondary",
              }}
            >
              {formatRange(currStart, currEnd)} · {period.prevLabel}
            </Typography>
          </Box>
        </Box>

        {postsQuery.isLoading && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
                gap: 2,
              }}
            >
              {[0, 1, 2, 3].map((i) => (
                <Skeleton
                  key={i}
                  variant="rounded"
                  height={118}
                  sx={{ borderRadius: "10px" }}
                />
              ))}
            </Box>
            <Skeleton variant="rounded" height={340} sx={{ borderRadius: "10px" }} />
          </Box>
        )}

        {postsQuery.isError && (
          <Alert
            severity="error"
            sx={{ borderRadius: "10px", mb: 2.5 }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => postsQuery.refetch()}
              >
                Retry
              </Button>
            }
          >
            {postsQuery.error?.message || "Could not load your purchases."}
          </Alert>
        )}

        {!postsQuery.isLoading &&
          !postsQuery.isError &&
          allPurchases.length === 0 && (
            <Box
              sx={{
                ...cardSx,
                px: 3,
                py: 8,
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 1.5,
              }}
            >
              <Typography
                component="h2"
                sx={{ fontSize: 20, fontWeight: 600, color: COLORS.plum }}
              >
                No purchases yet
              </Typography>
              <Typography
                sx={{
                  fontSize: 14,
                  color: "text.secondary",
                  maxWidth: 480,
                  lineHeight: 1.6,
                }}
              >
                Record your grocery purchases to see spending totals, product
                and shop breakdowns, and a history of everything you bought.
              </Typography>
              <Button
                component="a"
                href={makePostHref}
                variant="contained"
                sx={{ mt: 1, px: 3, fontWeight: 600 }}
              >
                Record a purchase
              </Button>
            </Box>
          )}

        {!postsQuery.isLoading &&
          !postsQuery.isError &&
          allPurchases.length > 0 && (
            <>
              {records.length === 0 && (
                <Alert severity="info" sx={{ mb: 2.5, borderRadius: "10px" }}>
                  No purchases recorded in this period. Try a longer time range.
                </Alert>
              )}

              {/* KPI cards */}
              <Box
                component="section"
                aria-label="Spending summary metrics"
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
                <MetricCard accent={COLORS.plum}>
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "baseline",
                      justifyContent: "space-between",
                      gap: 1,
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
                      {taka(kpis.totalCurrent)}
                    </Typography>
                    <Box
                      component="span"
                      sx={{
                        ...tabular,
                        px: 1,
                        py: "2px",
                        borderRadius: "999px",
                        fontSize: 11,
                        fontWeight: 600,
                        bgcolor: isSpendLower ? COLORS.greenBg : COLORS.redBg,
                        color: isSpendLower ? COLORS.green : COLORS.red,
                      }}
                    >
                      {diffBadge}
                    </Box>
                  </Box>
                  <Typography
                    sx={{
                      mt: 0.75,
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: COLORS.muted,
                    }}
                  >
                    Total Spent
                  </Typography>
                  <Typography
                    sx={{ mt: 0.25, fontSize: 11.5, color: COLORS.muted }}
                  >
                    {trendText}
                  </Typography>
                </MetricCard>

                <MetricCard accent={COLORS.slateBlue}>
                  <Typography
                    sx={{
                      ...tabular,
                      fontSize: 24,
                      fontWeight: 700,
                      color: COLORS.plum,
                    }}
                  >
                    {taka(kpis.totalPrevious)}
                  </Typography>
                  <Typography
                    sx={{
                      mt: 0.75,
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: COLORS.muted,
                    }}
                  >
                    Previous Period
                  </Typography>
                  <Typography
                    sx={{
                      ...tabular,
                      mt: 0.25,
                      fontSize: 11.5,
                      fontWeight: 500,
                      color:
                        Math.abs(diff) < 0.005
                          ? COLORS.muted
                          : isSpendLower
                            ? COLORS.green
                            : COLORS.red,
                    }}
                  >
                    {signedTaka(kpis.diff)} {period.prevLabel}
                  </Typography>
                </MetricCard>

                <MetricCard accent={COLORS.yellowDark}>
                  <Typography
                    sx={{
                      ...tabular,
                      fontSize: 24,
                      fontWeight: 700,
                      color: COLORS.plum,
                    }}
                  >
                    {taka(kpis.avgPerPurchase)}
                  </Typography>
                  <Typography
                    sx={{
                      mt: 0.75,
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: COLORS.muted,
                    }}
                  >
                    Avg. Per Purchase
                  </Typography>
                  <Typography
                    sx={{
                      ...tabular,
                      mt: 0.25,
                      fontSize: 11.5,
                      color: COLORS.muted,
                    }}
                  >
                    Across {kpis.tripCount}{" "}
                    {kpis.tripCount === 1 ? "receipt" : "receipts"}
                  </Typography>
                </MetricCard>

                <MetricCard accent={COLORS.green}>
                  <Typography
                    title={topShop?.name ?? "—"}
                    sx={{
                      fontSize: 20,
                      fontWeight: 700,
                      lineHeight: "32px",
                      color: COLORS.plum,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {topShop ? topShop.name : "—"}
                  </Typography>
                  <Typography
                    sx={{
                      mt: 0.75,
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.06em",
                      color: COLORS.muted,
                    }}
                  >
                    Top Shop
                  </Typography>
                  <Typography
                    sx={{
                      ...tabular,
                      mt: 0.25,
                      fontSize: 11.5,
                      color: COLORS.muted,
                    }}
                  >
                    {topShop
                      ? `${topShop.share.toFixed(0)}% of total spend (${taka(topShop.spent)})`
                      : "No purchases in this period"}
                  </Typography>
                </MetricCard>
              </Box>

              {/* Comparison and trend chart */}
              <Box
                component="section"
                aria-label="Spending overview"
                sx={{ ...cardSx, p: { xs: 2, sm: 2.5 }, mb: 2.5 }}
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
                    <Typography
                      component="h2"
                      sx={{
                        fontSize: 18,
                        fontWeight: 600,
                        color: COLORS.plum,
                      }}
                    >
                      Spending Overview
                    </Typography>
                    <Typography
                      sx={{
                        mt: 0.5,
                        fontSize: 12.5,
                        color: "text.secondary",
                      }}
                    >
                      {chartView === "comparison"
                        ? `Comparing last ${period.label.toLowerCase()} with the immediately preceding period.`
                        : `Total grocery spending across the last ${period.label.toLowerCase()} with average reference line.`}
                    </Typography>
                  </Box>

                  <Box
                    role="group"
                    aria-label="Chart view"
                    sx={{ ...toggleGroupSx, bgcolor: COLORS.neutral }}
                  >
                    {[
                      { key: "comparison", label: "Comparison" },
                      { key: "trend", label: "Trend" },
                    ].map((tab) => {
                      const active = chartView === tab.key;
                      return (
                        <Button
                          key={tab.key}
                          type="button"
                          disableElevation
                          onClick={() => {
                            setChartView(tab.key);
                            setHoveredIdx(null);
                          }}
                          sx={toggleButtonSx(active)}
                        >
                          {tab.label}
                        </Button>
                      );
                    })}
                  </Box>
                </Box>

                <Box
                  sx={{
                    mt: 2,
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 2.5,
                    color: COLORS.muted,
                    fontSize: 12,
                  }}
                >
                  {chartView === "comparison" ? (
                    <>
                      <Box
                        component="span"
                        sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}
                      >
                        <Box
                          component="span"
                          sx={{
                            display: "inline-block",
                            width: 12,
                            height: 12,
                            borderRadius: "3px",
                            bgcolor: COLORS.plum,
                          }}
                        />
                        Current Period
                      </Box>
                      <Box
                        component="span"
                        sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}
                      >
                        <Box
                          component="span"
                          sx={{
                            display: "inline-block",
                            width: 12,
                            height: 12,
                            borderRadius: "3px",
                            bgcolor: COLORS.plumMuted,
                          }}
                        />
                        Previous Period
                      </Box>
                    </>
                  ) : (
                    <>
                      <Box
                        component="span"
                        sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}
                      >
                        <Box
                          component="span"
                          sx={{
                            display: "inline-block",
                            width: 16,
                            height: 2.5,
                            borderRadius: "999px",
                            bgcolor: COLORS.plum,
                          }}
                        />
                        Total Spent
                      </Box>
                      <Box
                        component="span"
                        sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}
                      >
                        <Box
                          component="span"
                          sx={{
                            display: "inline-block",
                            width: 16,
                            borderTop: `2px dashed ${COLORS.yellowDark}`,
                          }}
                        />
                        Avg. per bucket ({taka(avgBucketSpend)})
                      </Box>
                    </>
                  )}
                </Box>

                {!hasChartData ? (
                  <Box
                    sx={{
                      mt: 2,
                      minHeight: 220,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "text.secondary",
                      fontSize: 13,
                      border: `1px dashed ${COLORS.border}`,
                      borderRadius: "8px",
                    }}
                  >
                    No spending recorded in this period.
                  </Box>
                ) : (
                  <Box
                    sx={{
                      position: "relative",
                      mt: 1.5,
                      width: "100%",
                      userSelect: "none",
                    }}
                    onMouseLeave={() => setHoveredIdx(null)}
                  >
                    <Box
                      component="svg"
                      viewBox={`0 0 ${W} ${H}`}
                      role="img"
                      aria-label="Grocery spending chart"
                      sx={{ width: "100%", height: "auto", overflow: "visible", display: "block" }}
                    >
                      <defs>
                        <linearGradient
                          id="spendAreaGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop offset="0%" stopColor={COLORS.plum} stopOpacity="0.18" />
                          <stop offset="100%" stopColor={COLORS.plum} stopOpacity="0.01" />
                        </linearGradient>
                      </defs>

                      {gridTicks.map((val, i) => {
                        const y = yScale(val);
                        return (
                          <g key={i}>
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
                              {takaTick(val)}
                            </text>
                          </g>
                        );
                      })}

                      {chartView === "comparison" &&
                        chartBuckets.map((b, i) => {
                          const slotW = plotW / chartBuckets.length;
                          const barW = Math.min(34, Math.max(12, slotW * 0.28));
                          const gap = 6;
                          const center = PAD.left + (i + 0.5) * slotW;
                          const currY = yScale(b.currentSpend);
                          const prevY = yScale(b.previousSpend);
                          const currH = Math.max(2, PAD.top + plotH - currY);
                          const prevH = Math.max(2, PAD.top + plotH - prevY);
                          const active = hoveredIdx === i;

                          return (
                            <g
                              key={i}
                              onMouseEnter={() => setHoveredIdx(i)}
                              style={{ cursor: "pointer" }}
                            >
                              {active && (
                                <rect
                                  x={center - slotW * 0.44}
                                  y={PAD.top}
                                  width={slotW * 0.88}
                                  height={plotH}
                                  rx="6"
                                  fill={COLORS.plumTint}
                                />
                              )}
                              <rect
                                x={center - barW - gap / 2}
                                y={prevY}
                                width={barW}
                                height={prevH}
                                rx="4"
                                fill={COLORS.plumMuted}
                                opacity={hoveredIdx === null || active ? 1 : 0.5}
                              />
                              <rect
                                x={center + gap / 2}
                                y={currY}
                                width={barW}
                                height={currH}
                                rx="4"
                                fill={COLORS.plum}
                                opacity={hoveredIdx === null || active ? 1 : 0.55}
                              />
                              <text
                                x={center}
                                y={H - 12}
                                textAnchor="middle"
                                fontSize="11.5"
                                fill={active ? COLORS.plum : COLORS.muted}
                                fontWeight={active ? "600" : "400"}
                              >
                                {b.label}
                              </text>
                              <rect
                                x={center - slotW / 2}
                                y={PAD.top}
                                width={slotW}
                                height={plotH}
                                fill="transparent"
                              />
                            </g>
                          );
                        })}

                      {chartView === "trend" && (
                        <>
                          <line
                            x1={PAD.left}
                            y1={yScale(avgBucketSpend)}
                            x2={W - PAD.right}
                            y2={yScale(avgBucketSpend)}
                            stroke={COLORS.yellowDark}
                            strokeWidth="1.6"
                            strokeDasharray="6 4"
                          />
                          <path d={trendAreaPath} fill="url(#spendAreaGrad)" />
                          <path
                            d={trendLinePath}
                            fill="none"
                            stroke={COLORS.plum}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {hoveredIdx !== null && (
                            <line
                              x1={xLine(hoveredIdx)}
                              y1={PAD.top}
                              x2={xLine(hoveredIdx)}
                              y2={PAD.top + plotH}
                              stroke={COLORS.plum}
                              strokeOpacity="0.3"
                              strokeDasharray="3 3"
                            />
                          )}
                          {chartBuckets.map((b, i) => {
                            const cx = xLine(i);
                            const cy = yScale(b.currentSpend);
                            const active = hoveredIdx === i;
                            return (
                              <g
                                key={i}
                                onMouseEnter={() => setHoveredIdx(i)}
                                style={{ cursor: "crosshair" }}
                              >
                                <circle
                                  cx={cx}
                                  cy={cy}
                                  r={active ? 6 : 4}
                                  fill="#FFFFFF"
                                  stroke={COLORS.plum}
                                  strokeWidth={active ? 2.5 : 2}
                                />
                                <text
                                  x={cx}
                                  y={H - 12}
                                  textAnchor="middle"
                                  fontSize="11.5"
                                  fill={active ? COLORS.plum : COLORS.muted}
                                  fontWeight={active ? "600" : "400"}
                                >
                                  {b.label}
                                </text>
                                <rect
                                  x={
                                    cx -
                                    Math.max(24, plotW / chartBuckets.length / 2)
                                  }
                                  y={PAD.top}
                                  width={Math.max(48, plotW / chartBuckets.length)}
                                  height={plotH}
                                  fill="transparent"
                                />
                              </g>
                            );
                          })}
                        </>
                      )}
                    </Box>

                    {hoveredBucket && hoveredIdx !== null && (
                      <Box
                        sx={{
                          pointerEvents: "none",
                          position: "absolute",
                          top: 8,
                          zIndex: 10,
                          minWidth: 200,
                          borderRadius: "8px",
                          border: `1px solid ${COLORS.border}`,
                          bgcolor: COLORS.surface,
                          px: 1.75,
                          py: 1.25,
                          fontSize: 12,
                          boxShadow: "0 10px 24px rgba(94,39,80,0.14)",
                          ...(hoveredIdx > chartBuckets.length / 2
                            ? { left: "16px" }
                            : { right: "16px" }),
                        }}
                      >
                        <Typography
                          sx={{
                            mb: 0.75,
                            fontWeight: 600,
                            color: COLORS.plum,
                            fontSize: 12,
                          }}
                        >
                          {hoveredBucket.label}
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
                            Current Period
                          </Box>
                          <Box
                            component="span"
                            sx={{
                              ...tabular,
                              fontWeight: 700,
                              color: COLORS.plum,
                            }}
                          >
                            {taka(hoveredBucket.currentSpend)}
                          </Box>
                        </Box>
                        {chartView === "comparison" ? (
                          <>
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
                                Previous Period
                              </Box>
                              <Box component="span" sx={{ ...tabular, fontWeight: 500 }}>
                                {taka(hoveredBucket.previousSpend)}
                              </Box>
                            </Box>
                            <Box
                              sx={{
                                mt: 1,
                                pt: 1,
                                borderTop: `1px solid ${COLORS.border}`,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 2,
                              }}
                            >
                              <Box component="span" sx={{ color: COLORS.muted }}>
                                Difference
                              </Box>
                              <Box
                                component="span"
                                sx={{
                                  ...tabular,
                                  fontWeight: 600,
                                  color:
                                    hoveredBucket.diff <= 0
                                      ? COLORS.green
                                      : COLORS.red,
                                }}
                              >
                                {hoveredBucket.diff > 0 ? "+" : "−"}
                                {taka(Math.abs(hoveredBucket.diff))} (
                                {hoveredBucket.diffPct > 0 ? "+" : ""}
                                {hoveredBucket.diffPct.toFixed(0)}%)
                              </Box>
                            </Box>
                          </>
                        ) : (
                          <Box
                            sx={{
                              mt: 1,
                              pt: 1,
                              borderTop: `1px solid ${COLORS.border}`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 2,
                            }}
                          >
                            <Box component="span" sx={{ color: COLORS.muted }}>
                              Shopping Trips
                            </Box>
                            <Box
                              component="span"
                              sx={{
                                ...tabular,
                                fontWeight: 600,
                                color: COLORS.slateBlue,
                              }}
                            >
                              {hoveredBucket.trips}{" "}
                              {hoveredBucket.trips === 1 ? "trip" : "trips"}
                            </Box>
                          </Box>
                        )}
                      </Box>
                    )}
                  </Box>
                )}
              </Box>

              {/* Breakdowns */}
              <Box
                component="section"
                aria-label="Spending breakdowns"
                sx={{
                  mb: 2.5,
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "minmax(0, 1fr)",
                    lg: "repeat(2, minmax(0, 1fr))",
                  },
                  gap: 2.5,
                }}
              >
                <Box sx={{ ...cardSx, p: { xs: 2, sm: 2.5 } }}>
                  <Box
                    sx={{
                      mb: 2,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                    }}
                  >
                    <Box>
                      <Typography
                        component="h2"
                        sx={{ fontSize: 16, fontWeight: 600, color: COLORS.plum }}
                      >
                        Spending by Product
                      </Typography>
                      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                        Click a product to filter your purchase history below
                      </Typography>
                    </Box>
                    {selectedProduct && (
                      <Button
                        size="small"
                        onClick={() => setSelectedProduct(null)}
                        sx={{
                          minWidth: 0,
                          p: 0,
                          fontSize: 12,
                          fontWeight: 600,
                          color: COLORS.plum,
                          "&:hover": {
                            bgcolor: "transparent",
                            textDecoration: "underline",
                          },
                        }}
                      >
                        Clear
                      </Button>
                    )}
                  </Box>

                  {productBreakdown.length === 0 ? (
                    <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                      No product spending in this period.
                    </Typography>
                  ) : (
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                      {productBreakdown.slice(0, 7).map((prod) => {
                        const active = selectedProduct === prod.key;
                        return (
                          <ButtonBase
                            key={prod.key}
                            type="button"
                            onClick={() =>
                              setSelectedProduct((prev) =>
                                prev === prod.key ? null : prod.key,
                              )
                            }
                            sx={{
                              width: "100%",
                              p: 1,
                              borderRadius: "8px",
                              textAlign: "left",
                              display: "block",
                              bgcolor: active ? COLORS.plumTint : "transparent",
                              "&:hover": {
                                bgcolor: active
                                  ? COLORS.plumTint
                                  : "rgba(94,39,80,0.04)",
                              },
                            }}
                          >
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: 1,
                                fontSize: 13,
                              }}
                            >
                              <Box sx={{ minWidth: 0 }}>
                                <Box
                                  component="span"
                                  sx={{
                                    fontWeight: 600,
                                    color: active ? COLORS.plum : "text.primary",
                                  }}
                                >
                                  {prod.name}
                                </Box>
                                <Box
                                  component="span"
                                  sx={{
                                    ml: 1,
                                    fontSize: 11.5,
                                    color: COLORS.muted,
                                  }}
                                >
                                  {formatQty(prod.qty)} bought · {prod.purchases}×
                                </Box>
                              </Box>
                              <Box
                                sx={{
                                  ...tabular,
                                  flexShrink: 0,
                                  textAlign: "right",
                                }}
                              >
                                <Box
                                  component="span"
                                  sx={{ fontWeight: 700, color: COLORS.plum }}
                                >
                                  {taka(prod.spent)}
                                </Box>
                                <Box
                                  component="span"
                                  sx={{
                                    ml: 0.75,
                                    fontSize: 11.5,
                                    color: COLORS.muted,
                                  }}
                                >
                                  ({prod.share.toFixed(1)}%)
                                </Box>
                              </Box>
                            </Box>
                            <Box
                              sx={{
                                mt: 0.75,
                                height: 8,
                                width: "100%",
                                overflow: "hidden",
                                borderRadius: "999px",
                                bgcolor: COLORS.neutral,
                              }}
                            >
                              <Box
                                sx={{
                                  height: "100%",
                                  borderRadius: "999px",
                                  width: `${Math.max(4, prod.share)}%`,
                                  bgcolor: active
                                    ? COLORS.plum
                                    : COLORS.plumSoft,
                                  transition: "width 0.3s ease",
                                }}
                              />
                            </Box>
                          </ButtonBase>
                        );
                      })}
                    </Box>
                  )}
                </Box>

                <Box sx={{ ...cardSx, p: { xs: 2, sm: 2.5 } }}>
                  <Box
                    sx={{
                      mb: 2,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 1,
                    }}
                  >
                    <Box>
                      <Typography
                        component="h2"
                        sx={{ fontSize: 16, fontWeight: 600, color: COLORS.plum }}
                      >
                        Spending by Shop
                      </Typography>
                      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
                        Click a shop to filter your purchase history below
                      </Typography>
                    </Box>
                    {selectedShop && (
                      <Button
                        size="small"
                        onClick={() => setSelectedShop(null)}
                        sx={{
                          minWidth: 0,
                          p: 0,
                          fontSize: 12,
                          fontWeight: 600,
                          color: COLORS.plum,
                          "&:hover": {
                            bgcolor: "transparent",
                            textDecoration: "underline",
                          },
                        }}
                      >
                        Clear
                      </Button>
                    )}
                  </Box>

                  {shopBreakdown.length === 0 ? (
                    <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
                      No shop spending in this period.
                    </Typography>
                  ) : (
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: { xs: "column", sm: "row" },
                        alignItems: { xs: "center", sm: "flex-start" },
                        gap: 2.5,
                      }}
                    >
                      <Box
                        sx={{
                          position: "relative",
                          width: 132,
                          height: 132,
                          flexShrink: 0,
                        }}
                      >
                        <Box
                          component="svg"
                          viewBox="0 0 120 120"
                          sx={{
                            width: "100%",
                            height: "100%",
                            transform: "rotate(-90deg)",
                          }}
                        >
                          <circle
                            cx="60"
                            cy="60"
                            r={donutRadius}
                            fill="none"
                            stroke={COLORS.neutral}
                            strokeWidth="14"
                          />
                          {donutSegments.map((seg) => (
                            <circle
                              key={seg.key}
                              cx="60"
                              cy="60"
                              r={donutRadius}
                              fill="none"
                              stroke={seg.color}
                              strokeWidth={selectedShop === seg.key ? "17" : "14"}
                              strokeDasharray={`${seg.dash} ${Math.max(0, donutCircumference - seg.dash)}`}
                              strokeDashoffset={seg.offset}
                              style={{ transition: "stroke-width 0.15s ease" }}
                            />
                          ))}
                        </Box>
                        <Box
                          sx={{
                            pointerEvents: "none",
                            position: "absolute",
                            inset: 0,
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            textAlign: "center",
                            px: 1.5,
                          }}
                        >
                          <Box
                            component="span"
                            sx={{
                              fontSize: 10,
                              fontWeight: 600,
                              textTransform: "uppercase",
                              color: COLORS.muted,
                            }}
                          >
                            Total
                          </Box>
                          <Box
                            component="span"
                            sx={{
                              ...tabular,
                              fontSize: 13.5,
                              fontWeight: 700,
                              color: COLORS.plum,
                            }}
                          >
                            {taka(kpis.totalCurrent)}
                          </Box>
                        </Box>
                      </Box>

                      <Box
                        sx={{
                          width: "100%",
                          flex: 1,
                          display: "flex",
                          flexDirection: "column",
                          gap: 0.75,
                          maxHeight: 280,
                          overflowY: "auto",
                          pr: 0.5,
                        }}
                      >
                        {donutSegments.map((shop) => {
                          const active = selectedShop === shop.key;
                          return (
                            <ButtonBase
                              key={shop.key}
                              type="button"
                              onClick={() =>
                                setSelectedShop((prev) =>
                                  prev === shop.key ? null : shop.key,
                                )
                              }
                              sx={{
                                width: "100%",
                                p: 1,
                                borderRadius: "8px",
                                textAlign: "left",
                                display: "block",
                                bgcolor: active ? COLORS.plumTint : "transparent",
                                "&:hover": {
                                  bgcolor: active
                                    ? COLORS.plumTint
                                    : "rgba(94,39,80,0.04)",
                                },
                              }}
                            >
                              <Box
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  gap: 1,
                                  fontSize: 12.5,
                                }}
                              >
                                <Box
                                  sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 1,
                                    minWidth: 0,
                                  }}
                                >
                                  <Box
                                    component="span"
                                    sx={{
                                      width: 10,
                                      height: 10,
                                      borderRadius: "999px",
                                      flexShrink: 0,
                                      bgcolor: shop.color,
                                    }}
                                  />
                                  <Box
                                    component="span"
                                    sx={{
                                      fontWeight: 600,
                                      color: active ? COLORS.plum : "text.primary",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {shop.name}
                                  </Box>
                                </Box>
                                <Box
                                  component="span"
                                  sx={{
                                    ...tabular,
                                    flexShrink: 0,
                                    fontWeight: 700,
                                    color: COLORS.plum,
                                  }}
                                >
                                  {taka(shop.spent)}
                                </Box>
                              </Box>
                              <Box
                                sx={{
                                  mt: 0.5,
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  fontSize: 11,
                                  color: COLORS.muted,
                                }}
                              >
                                <Box component="span">
                                  {shop.visits}{" "}
                                  {shop.visits === 1 ? "visit" : "visits"}
                                </Box>
                                <Box component="span" sx={tabular}>
                                  {shop.share.toFixed(1)}%
                                </Box>
                              </Box>
                              <Box
                                sx={{
                                  mt: 0.5,
                                  height: 6,
                                  width: "100%",
                                  overflow: "hidden",
                                  borderRadius: "999px",
                                  bgcolor: COLORS.neutral,
                                }}
                              >
                                <Box
                                  sx={{
                                    height: "100%",
                                    borderRadius: "999px",
                                    width: `${Math.max(5, shop.share)}%`,
                                    bgcolor: shop.color,
                                    transition: "width 0.3s ease",
                                  }}
                                />
                              </Box>
                            </ButtonBase>
                          );
                        })}
                      </Box>
                    </Box>
                  )}
                </Box>
              </Box>

              {/* Purchase history */}
              <Box
                component="section"
                aria-label="Personal grocery purchase history"
                sx={{ ...cardSx, overflow: "hidden" }}
              >
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    alignItems: { sm: "center" },
                    justifyContent: "space-between",
                    gap: 1.5,
                    p: 2,
                    px: { sm: 2.5 },
                    borderBottom: `1px solid ${COLORS.border}`,
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 1,
                    }}
                  >
                    <Typography
                      component="h2"
                      sx={{ fontSize: 16, fontWeight: 600, color: COLORS.plum }}
                    >
                      Purchase History
                    </Typography>
                    <Box
                      component="span"
                      sx={{
                        ...tabular,
                        px: 1.25,
                        py: "2px",
                        borderRadius: "999px",
                        fontSize: 11,
                        fontWeight: 600,
                        bgcolor: COLORS.neutral,
                        color: COLORS.plum,
                      }}
                    >
                      {filteredHistory.length}
                    </Box>

                    {selectedProduct && (
                      <Chip
                        size="small"
                        label={`Product: ${selectedProductName}`}
                        onDelete={() => setSelectedProduct(null)}
                        sx={{
                          height: 24,
                          fontSize: 11.5,
                          fontWeight: 600,
                          bgcolor: COLORS.plumTint,
                          color: COLORS.plum,
                          "& .MuiChip-deleteIcon": {
                            color: COLORS.plum,
                            fontSize: 16,
                          },
                        }}
                      />
                    )}
                    {selectedShop && (
                      <Chip
                        size="small"
                        label={`Shop: ${selectedShopName}`}
                        onDelete={() => setSelectedShop(null)}
                        sx={{
                          height: 24,
                          fontSize: 11.5,
                          fontWeight: 600,
                          bgcolor: COLORS.plumTint,
                          color: COLORS.plum,
                          "& .MuiChip-deleteIcon": {
                            color: COLORS.plum,
                            fontSize: 16,
                          },
                        }}
                      />
                    )}
                  </Box>

                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      width: { xs: "100%", sm: 260 },
                      height: 36,
                      px: 1.25,
                      bgcolor: COLORS.surface,
                      border: `1px solid ${COLORS.inputBorder}`,
                      borderRadius: "7px",
                      "&:focus-within": {
                        borderColor: COLORS.plum,
                      },
                    }}
                  >
                    <SearchRoundedIcon
                      sx={{ fontSize: 18, color: "text.secondary" }}
                    />
                    <InputBase
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search product or shop..."
                      inputProps={{ "aria-label": "Search product or shop" }}
                      sx={{
                        flex: 1,
                        fontSize: 12.5,
                        color: "text.primary",
                      }}
                    />
                  </Box>
                </Box>

                <TableContainer>
                  <Table
                    size="small"
                    sx={{
                      minWidth: 700,
                      borderCollapse: "collapse",
                    }}
                  >
                    <TableHead>
                      <TableRow
                        sx={{
                          bgcolor: COLORS.neutral,
                          "& th": {
                            py: 1.25,
                            fontSize: 11,
                            fontWeight: 600,
                            textTransform: "uppercase",
                            letterSpacing: "0.06em",
                            color: COLORS.muted,
                            borderBottom: `1px solid ${COLORS.border}`,
                          },
                        }}
                      >
                        <TableCell sx={{ px: "20px" }}>Date</TableCell>
                        <TableCell sx={{ px: 2 }}>Shop &amp; Area</TableCell>
                        <TableCell sx={{ px: 2 }}>Items Summary</TableCell>
                        <TableCell align="right" sx={{ px: 2 }}>
                          Total
                        </TableCell>
                        <TableCell align="right" sx={{ px: "20px" }}>
                          Details
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredHistory.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            align="center"
                            sx={{
                              px: 2.5,
                              py: 5,
                              fontSize: 13,
                              color: "text.secondary",
                              borderBottom: 0,
                            }}
                          >
                            No purchase records match your current filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredHistory.map((rec) => {
                          const isOpen = expandedIds.has(rec.id);
                          return (
                            <FragmentRow
                              key={rec.id}
                              rec={rec}
                              isOpen={isOpen}
                              onToggle={() => toggleExpand(rec.id)}
                              selectedProduct={selectedProduct}
                              taka={taka}
                            />
                          );
                        })
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Box>
            </>
          )}
      </Box>
    </Box>
  );
}

function FragmentRow({ rec, isOpen, onToggle, selectedProduct, taka }) {
  return (
    <>
      <TableRow
        sx={{
          verticalAlign: "top",
          "&:hover": { bgcolor: COLORS.bg },
          "& td": {
            borderBottom: `1px solid ${COLORS.border}`,
          },
        }}
      >
        <TableCell
          sx={{
            ...tabular,
            px: "20px",
            py: 1.75,
            whiteSpace: "nowrap",
            color: COLORS.muted,
            borderBottom: `1px solid ${COLORS.border}`,
          }}
        >
          {formatFullDate(rec.dateObj)}
        </TableCell>
        <TableCell sx={{ px: 2, py: 1.75 }}>
          <Typography
            sx={{ fontSize: 13, fontWeight: 600, color: "text.primary" }}
          >
            {rec.shopName}
          </Typography>
          {rec.shopLocation && (
            <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
              {rec.shopLocation}
            </Typography>
          )}
        </TableCell>
        <TableCell sx={{ px: 2, py: 1.75 }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {rec.items.slice(0, 3).map((it) => {
              const highlighted = selectedProduct === it.productKey;
              return (
                <Box
                  key={it.id ?? `${it.productKey}-${it.name}`}
                  component="span"
                  sx={{
                    px: 1,
                    py: "2px",
                    borderRadius: "5px",
                    fontSize: 11.5,
                    fontWeight: 500,
                    bgcolor: highlighted ? COLORS.plumTint : COLORS.neutral,
                    color: highlighted ? COLORS.plum : "text.primary",
                  }}
                >
                  {it.name}
                </Box>
              );
            })}
            {rec.items.length > 3 && (
              <Box
                component="span"
                sx={{
                  px: 1,
                  py: "2px",
                  borderRadius: "5px",
                  fontSize: 11.5,
                  fontWeight: 500,
                  bgcolor: COLORS.bg,
                  color: COLORS.muted,
                }}
              >
                +{rec.items.length - 3} more
              </Box>
            )}
            {rec.items.length === 0 && (
              <Typography sx={{ fontSize: 11.5, color: "text.secondary" }}>
                No items
              </Typography>
            )}
          </Box>
        </TableCell>
        <TableCell
          align="right"
          sx={{
            ...tabular,
            px: 2,
            py: 1.75,
            whiteSpace: "nowrap",
            fontWeight: 700,
            color: COLORS.plum,
          }}
        >
          {taka(rec.total)}
        </TableCell>
        <TableCell align="right" sx={{ px: "20px", py: 1.25, whiteSpace: "nowrap" }}>
          <Button
            type="button"
            variant="outlined"
            size="small"
            onClick={onToggle}
            aria-expanded={isOpen}
            endIcon={
              <ExpandMoreRoundedIcon
                sx={{
                  fontSize: 16,
                  transform: isOpen ? "rotate(180deg)" : "none",
                  transition: "transform 0.15s ease",
                }}
              />
            }
            sx={{
              minWidth: 0,
              px: 1.25,
              py: 0.5,
              fontSize: 12,
              fontWeight: 600,
              color: COLORS.plum,
              borderColor: COLORS.inputBorder,
              borderRadius: "6px",
              "&:hover": {
                borderColor: COLORS.plum,
                bgcolor: COLORS.plumTint,
              },
            }}
          >
            {isOpen ? "Hide items" : "View items"}
          </Button>
        </TableCell>
      </TableRow>

      {isOpen && (
        <TableRow sx={{ bgcolor: COLORS.plumTint }}>
          <TableCell
            colSpan={5}
            sx={{
              px: "20px",
              py: 1.75,
              borderBottom: `1px solid ${COLORS.border}`,
            }}
          >
            <Box
              sx={{
                ...cardSx,
                p: 1.75,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 2,
                  pb: 1,
                  mb: 0.5,
                  borderBottom: `1px solid ${COLORS.border}`,
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  color: COLORS.muted,
                }}
              >
                <Box component="span">
                  Itemized Receipt ({rec.items.length}{" "}
                  {rec.items.length === 1 ? "item" : "items"})
                </Box>
                <Box component="span">Subtotal</Box>
              </Box>

              {rec.items.map((it, i) => (
                <Box
                  key={it.id ?? `${it.productKey}-${i}`}
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    py: 1,
                    borderBottom:
                      i === rec.items.length - 1
                        ? "none"
                        : `1px solid ${COLORS.border}`,
                    fontSize: 12.5,
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      gap: 1,
                    }}
                  >
                    <Box
                      component="span"
                      sx={{ fontWeight: 600, color: "text.primary" }}
                    >
                      {it.name}
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        px: 0.75,
                        py: "2px",
                        borderRadius: "4px",
                        fontSize: 10.5,
                        fontWeight: 600,
                        bgcolor: COLORS.neutral,
                        color: COLORS.muted,
                      }}
                    >
                      {it.category}
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        ...tabular,
                        fontSize: 11.5,
                        color: COLORS.muted,
                      }}
                    >
                      {formatQty(it.qty)} × {itemSizeLabel(it) || "—"} @{" "}
                      {taka(it.price)}
                    </Box>
                  </Box>
                  <Box
                    component="span"
                    sx={{
                      ...tabular,
                      fontWeight: 600,
                      color: COLORS.plum,
                    }}
                  >
                    {taka(it.subtotal)}
                  </Box>
                </Box>
              ))}

              {rec.items.length === 0 && (
                <Typography sx={{ fontSize: 12.5, color: "text.secondary" }}>
                  No items recorded for this purchase.
                </Typography>
              )}

              {rec.notes && (
                <>
                  <Divider sx={{ my: 1 }} />
                  <Typography
                    sx={{ fontSize: 12, color: "text.secondary" }}
                  >
                    Notes: {rec.notes}
                  </Typography>
                </>
              )}
            </Box>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
