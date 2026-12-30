import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Skeleton, Typography } from "@mui/material";
import { useListWatches } from "../../api/watch.api";
import WatchCard from "./WatchCard";

export default function WatchPage() {
  // Default watches to [] so .length and .map() are safe before data arrives
  const { data: watches = [], isLoading, isError, error, refetch } = useListWatches();

  return (
    // Centered single-column container matching CartList
    <Box sx={{ maxWidth: 800, mx: "auto", px: 2, py: 4 }}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 1,
          mb: 3,
        }}
      >
        <Typography component="h1" sx={{ fontSize: 30, fontWeight: 600 }}>
          Your watch list
        </Typography>

        {/* Hide the count while loading or on error so it doesn't flash "0 products" */}
        {!isLoading && !isError && (
          <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
            {watches.length} {watches.length === 1 ? "product" : "products"}
          </Typography>
        )}
      </Box>

      {/* Error, loading, and empty states */}
      {isError && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={<Button onClick={() => refetch()}>Retry</Button>}
        >
          {error.message}
        </Alert>
      )}
      {isLoading && <Skeleton variant="rounded" height={180} />}
      {!isLoading && !isError && watches.length === 0 && (
        <Box sx={{ py: 4 }}>
          <Typography sx={{ color: "text.secondary", mb: 2 }}>
            You aren't watching any products yet. Open a product page and click
            Watch to get email alerts when a cheaper deal is posted nearby.
          </Typography>
          <Button
            variant="contained"
            component={RouterLink}
            to="/community/products"
          >
            Browse products
          </Button>
        </Box>
      )}

      {/* Render one WatchCard per watched product */}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {watches.map((watch) => (
          // Watch has no id column — (userId, productId) is the composite primary key.
          // Every watch here belongs to the logged-in user, so productId is unique.
          <WatchCard key={watch.productId} watch={watch} />
        ))}
      </Box>
    </Box>
  );
}
