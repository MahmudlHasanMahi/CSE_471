import { useState } from "react";
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText,
  DialogTitle, MenuItem, Paper, Stack, TextField, Typography,
} from "@mui/material";

const shopTypes = [{ id: "physical", name: "Physical" }, { id: "online", name: "Online" }];
const shopStatuses = [
  { id: "active", name: "Active" },
  { id: "pending", name: "Pending" },
  { id: "closed", name: "Closed" },
  { id: "hidden", name: "Hidden" },
];
const units = [
  { id: "g", name: "Grams (g)" }, { id: "kg", name: "Kilograms (kg)" },
  { id: "ml", name: "Milliliters (ml)" }, { id: "l", name: "Liters (l)" },
  { id: "pcs", name: "Pieces (pcs)" },
];

const shopFields = [
  { name: "name", label: "Shop name", required: true, maxLength: 120 },
  { name: "shopType", label: "Shop type", options: shopTypes, initial: "physical", required: true },
  { name: "location", label: "Location", required: true, maxLength: 200 },
  { name: "address", label: "Street address", required: true, maxLength: 300 },
  { name: "latitude", label: "Latitude", type: "number", min: -90, max: 90 },
  { name: "longitude", label: "Longitude", type: "number", min: -180, max: 180 },
  { name: "contactPhone", label: "Contact phone", type: "tel" },
  { name: "contactEmail", label: "Contact email", type: "email" },
];

function getFields(label, categories, isEditing) {
  if (label === "shop") {
    return isEditing
      ? [...shopFields.slice(0, 2), { name: "status", label: "Business status", options: shopStatuses, required: true }, ...shopFields.slice(2)]
      : shopFields;
  }

  return [
    { name: "name", label: "Product name", required: true },
    { name: "categoryId", label: "Category", options: categories, required: true },
    { name: "brand", label: "Brand" },
    { name: "variant", label: "Variant" },
    { name: "barcode", label: "Barcode", inputMode: "numeric" },
    { name: "packageQuantity", label: "Standard package quantity", type: "number", min: 0, required: true },
    { name: "unit", label: "Measurement unit", options: units, required: true },
    { name: "sourcePrice", label: "Base listed price (৳)", type: "number", min: 0 },
  ];
}

function Field({ field, value, onChange }) {
  const { name, label, options, type, required, maxLength, min, max, inputMode } = field;
  return (
    <TextField
      select={Boolean(options)}
      fullWidth
      autoFocus={name === "name"}
      label={label}
      name={name}
      type={type}
      required={required}
      value={value}
      onChange={(event) => onChange(name, event.target.value)}
      slotProps={{
        htmlInput: { maxLength, min, max, inputMode, step: type === "number" ? "any" : undefined },
      }}
    >
      {options?.map(({ id, name }) => <MenuItem key={id} value={id}>{name}</MenuItem>)}
    </TextField>
  );
}

function buildPayload(fields, values) {
  const payload = {};
  for (const { name, label, required, type } of fields) {
    const value = String(values[name] ?? "").trim();
    if (required && !value) throw new Error(`${label} is required.`);
    if (!value && name === "sourcePrice") continue;
    payload[name] = value && type === "number" ? Number(value) : value || null;
  }
  if (payload.packageQuantity !== undefined && !(payload.packageQuantity > 0)) {
    throw new Error("Standard package quantity must be greater than zero.");
  }
  if ((payload.latitude == null) !== (payload.longitude == null)) {
    throw new Error("Enter both latitude and longitude, or leave both blank.");
  }
  return payload;
}

function candidateDetails(candidate) {
  return [candidate.brand, candidate.variant, candidate.barcode, candidate.location, candidate.address]
    .filter(Boolean).join(" · ");
}

export default function CatalogRecordDialog({
  label, record, categoryQuery, mutation, onClose, onSuccess, onUseExisting,
}) {
  const isEditing = Boolean(record);
  const fields = getFields(label, categoryQuery?.data?.items ?? [], isEditing);
  const [values, setValues] = useState(() => Object.fromEntries(
    fields.map(({ name, initial }) => [name, record?.[name] ?? initial ?? ""]),
  ));
  const [error, setError] = useState("");
  const [review, setReview] = useState(null);
  const busy = mutation.isPending;

  async function save(payload, override = false) {
    setError("");
    try {
      await mutation.mutateAsync(override ? { ...payload, allowDuplicate: true } : payload);
      onSuccess();
    } catch (err) {
      if (!override && err.duplicateCandidates?.length) {
        setReview({ payload, candidates: err.duplicateCandidates });
        return;
      }
      setReview(null);
      setError(err.message);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (busy) return;
    try {
      const payload = buildPayload(fields, values);
      void save(isEditing ? { id: record.id, ...payload } : payload);
    } catch (err) {
      setError(err.message);
    }
  }

  function close() {
    if (review) setReview(null);
    else onClose();
  }

  return (
    <Dialog open fullWidth maxWidth="sm" onClose={busy ? undefined : close} aria-labelledby="record-title">
      <DialogTitle id="record-title">
        {review ? `Possible duplicate ${label}` : `${isEditing ? "Edit" : "Add"} ${label}`}
      </DialogTitle>
      {review ? (
        <>
          <DialogContent>
            <Stack spacing={2}>
              <DialogContentText>Review the existing records before creating another one.</DialogContentText>
              {review.candidates.map((candidate) => (
                <Paper key={candidate.id} variant="outlined" sx={{ p: 2, overflowWrap: "anywhere" }}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1} justifyContent="space-between">
                    <Box>
                      <Typography fontWeight={700}>{candidate.name || candidate.label || candidate.id}</Typography>
                      <Typography variant="body2" color="text.secondary">{candidateDetails(candidate)}</Typography>
                    </Box>
                    <Button onClick={() => onUseExisting(candidate)} disabled={busy}>Use existing</Button>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={close} disabled={busy}>Back to form</Button>
            <Button variant="contained" onClick={() => save(review.payload, true)} disabled={busy}>
              {busy ? "Creating…" : "Create anyway"}
            </Button>
          </DialogActions>
        </>
      ) : (
        <Box component="form" onSubmit={submit}>
          <DialogContent>
            <Stack spacing={2}>
              {error && <Alert severity="error">{error}</Alert>}
              {categoryQuery?.isError && (
                <Alert
                  severity="error"
                  action={<Button color="inherit" onClick={() => categoryQuery.refetch()}>Retry</Button>}
                >
                  {categoryQuery.error.message}
                </Alert>
              )}
              {categoryQuery?.isLoading && <Typography>Loading categories…</Typography>}
              {categoryQuery?.isSuccess && !categoryQuery.data.items.length && !record?.categoryId && (
                <Alert severity="warning">No product categories are available.</Alert>
              )}
              <Box sx={{ pt: 1, display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" } }}>
                {fields.map((field) => {
                  const originalValue = record?.[field.name];
                  const options = field.options;
                  const fieldWithCurrentOption = options && originalValue && !options.some(({ id }) => id === originalValue)
                    ? {
                        ...field,
                        options: [...options, {
                          id: originalValue,
                          name: field.name === "categoryId" ? record.category?.name ?? originalValue : originalValue,
                        }],
                      }
                    : field;
                  return (
                    <Field
                      key={field.name}
                      field={fieldWithCurrentOption}
                      value={values[field.name]}
                      onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
                    />
                  );
                })}
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={close} disabled={busy}>Cancel</Button>
            <Button
              type="submit"
              variant="contained"
              disabled={busy || (label === "product" && !values.categoryId && !categoryQuery?.data?.items?.length)}
            >
              {busy ? "Saving…" : isEditing ? "Save changes" : `Create ${label}`}
            </Button>
          </DialogActions>
        </Box>
      )}
    </Dialog>
  );
}
