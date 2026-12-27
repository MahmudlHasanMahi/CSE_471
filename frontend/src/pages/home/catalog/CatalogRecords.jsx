import { useState } from "react";
import { Alert, Button, Stack, Typography } from "@mui/material";
import CatalogRecordDialog from "./CatalogRecordDialog";
import { CatalogCard, CatalogFilters, CatalogGrid, CatalogLoading, CatalogQueryError, CatalogStatusDialog } from "./CatalogUi";

export default function CatalogRecords({ label, query, categoryQuery, create, update, deactivate, reactivate }) {
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(null);
  const [statusRecord, setStatusRecord] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [notice, setNotice] = useState("");
  const records = (query.data ?? []).filter((record) => {
    if (selectedId) return record.id === selectedId;
    if (status !== "all" && record.isActive !== (status === "active")) return false;
    const searchable = [record.name, ...recordDetails(label, record).map(({ value }) => value)];
    return searchable.some((value) => String(value).toLowerCase().includes(search.trim().toLowerCase()));
  });

  function closeStatus() {
    deactivate.reset();
    reactivate.reset();
    setStatusRecord(null);
  }

  function useExisting(candidate) {
    setForm(null);
    setSelectedId(candidate.id);
    setNotice("");
    if (!query.data?.some(({ id }) => id === candidate.id)) void query.refetch();
  }

  return (
    <Stack spacing={2.5}>
      <Stack direction="row" gap={2} justifyContent="space-between" alignItems="center">
        <Typography variant="h5" component="h2" fontWeight={700}>{label === "shop" ? "Shops" : "Products"}</Typography>
        <Button variant="contained" onClick={() => setForm({})}>Add {label}</Button>
      </Stack>
      {notice && <Alert severity="success" onClose={() => setNotice("")}>{notice}</Alert>}
      {selectedId ? (
        <Alert severity="info" action={<Button color="inherit" onClick={() => setSelectedId(null)}>Show all</Button>}>
          Showing the existing record you selected.
        </Alert>
      ) : <CatalogFilters search={search} onSearch={setSearch} status={status} onStatus={setStatus} />}
      {query.isError && <CatalogQueryError query={query} />}
      {query.isPending && <CatalogLoading />}
      {query.isSuccess && !records.length && (
        <Typography color="text.secondary">
          {selectedId ? "The selected record is unavailable in the catalog list." : "No records match these filters."}
        </Typography>
      )}
      {records.length > 0 && (
        <CatalogGrid>
          {records.map((record) => (
            <CatalogCard
              key={record.id}
              title={record.name}
              details={recordDetails(label, record)}
              active={record.isActive}
              onEdit={() => setForm({ record })}
              onChangeStatus={() => setStatusRecord(record)}
            />
          ))}
        </CatalogGrid>
      )}
      {form && (
        <CatalogRecordDialog
          label={label}
          record={form.record}
          categoryQuery={categoryQuery}
          mutation={form.record ? update : create}
          onClose={() => setForm(null)}
          onUseExisting={useExisting}
          onSuccess={() => {
            if (!form.record) {
              setSelectedId(null);
              setSearch("");
              setStatus("active");
            }
            setNotice(form.record ? "Changes saved." : `${label === "shop" ? "Shop" : "Product"} created.`);
            setForm(null);
          }}
        />
      )}
      {statusRecord && (
        <CatalogStatusDialog
          label={label}
          title={statusRecord.name}
          active={statusRecord.isActive}
          mutation={statusRecord.isActive ? deactivate : reactivate}
          value={statusRecord.id}
          onClose={closeStatus}
          onSuccess={() => {
            setNotice(statusRecord.isActive ? "Record deactivated." : "Record reactivated.");
            closeStatus();
          }}
        />
      )}
    </Stack>
  );
}

function recordDetails(label, record) {
  const fields = label === "shop" ? {
    Location: record.location,
    Address: record.address,
    "Shop type": record.shopType,
    Coordinates: record.latitude == null || record.longitude == null ? null : `${record.latitude}, ${record.longitude}`,
    Phone: record.contactPhone,
    Email: record.contactEmail,
  } : {
    Category: record.category?.name,
    Brand: record.brand,
    Variant: record.variant,
    Barcode: record.barcode,
    Package: [record.packageQuantity, record.unit].filter((value) => value != null && value !== "").join(" "),
  };
  return Object.entries(fields).filter(([, value]) => value != null && value !== "")
    .map(([label, value]) => ({ label, value }));
}
