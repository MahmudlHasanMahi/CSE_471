import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogContentText, DialogTitle, MenuItem, Paper, Stack,
  TextField, Typography,
} from "@mui/material";

export function CatalogFilters({ search, onSearch, status, onStatus }) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
      <TextField
        label="Search catalog"
        size="small"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        sx={{ flex: 1 }}
      />
      <TextField
        select
        label="Status"
        size="small"
        value={status}
        onChange={(event) => onStatus(event.target.value)}
        sx={{ minWidth: 150 }}
      >
        <MenuItem value="all">All statuses</MenuItem>
        <MenuItem value="active">Active</MenuItem>
        <MenuItem value="inactive">Inactive</MenuItem>
      </TextField>
    </Stack>
  );
}

export function CatalogQueryError({ query }) {
  return (
    <Alert
      severity="error"
      action={<Button color="inherit" size="small" onClick={() => query.refetch()}>Retry</Button>}
    >
      {query.error.message}
    </Alert>
  );
}

export function CatalogLoading() {
  return <CircularProgress size={24} aria-label="Loading catalog" />;
}

export function CatalogGrid({ children }) {
  return (
    <Box
      component="ul"
      sx={{
        listStyle: "none", p: 0, m: 0, display: "grid", gap: 2,
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" },
      }}
    >
      {children}
    </Box>
  );
}

export function CatalogCard({ title, details, active, onEdit, onChangeStatus }) {
  const action = active ? "Deactivate" : "Reactivate";
  return (
    <Paper component="li" variant="outlined" sx={{ p: 2, overflowWrap: "anywhere" }}>
      <Stack spacing={1.5} justifyContent="space-between" sx={{ height: "100%" }}>
        <Box>
          <Stack direction="row" alignItems="flex-start" justifyContent="space-between" gap={1}>
            <Typography variant="subtitle1" component="h3" fontWeight={700}>{title}</Typography>
            <Chip
              label={active ? "Active" : "Inactive"}
              size="small"
              color={active ? "success" : "default"}
              variant="outlined"
            />
          </Stack>
          {details.map(({ label, value }) => (
            <Typography key={label} variant="body2" color="text.secondary">
              {label}: {value}
            </Typography>
          ))}
        </Box>
        {(onEdit || onChangeStatus) && (
          <Stack direction="row" flexWrap="wrap" gap={1}>
            {onEdit && <Button size="small" onClick={onEdit} aria-label={`Edit ${title}`}>Edit</Button>}
            {onChangeStatus && (
              <Button
                size="small"
                color={active ? "error" : "primary"}
                onClick={onChangeStatus}
                aria-label={`${action} ${title}`}
              >
                {action}
              </Button>
            )}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}

export function CatalogStatusDialog({ label, title, active, mutation, value, onClose, onSuccess }) {
  const action = active ? "Deactivate" : "Reactivate";
  async function confirm() {
    try {
      await mutation.mutateAsync(value);
      onSuccess();
    } catch {
      // React Query retains the error so the administrator can retry.
    }
  }

  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} aria-labelledby="catalog-status-title">
      <DialogTitle id="catalog-status-title">{action} {label}?</DialogTitle>
      <DialogContent>
        <DialogContentText>“{title}” will be marked {active ? "inactive" : "active"}.</DialogContentText>
        {mutation.isError && <Alert severity="error" sx={{ mt: 2 }}>{mutation.error.message}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button color={active ? "error" : "primary"} variant="contained" onClick={confirm} disabled={mutation.isPending}>
          {mutation.isPending ? "Saving…" : action}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
