import { useState } from "react";
import { Alert, Autocomplete, Box, Button, ButtonBase, TextField, Typography } from "@mui/material";
import { ProductPicker, ShopPicker } from "./EntityPickers";
import { FLAIR_SUGGESTIONS, fieldSx, primaryButtonSx, softButtonSx, tints } from "./helpers";

// Limits match com_post.validation.js
const MAX_TITLE = 200;
const MAX_BODY = 10000;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const MAX_LINKS = 10;

const EMPTY = { title: "", description: "", tags: [], products: [], shops: [] };

const toForm = (post) =>
  post
    ? {
        title: post.title,
        description: post.description,
        tags: post.tags,
        products: post.products,
        shops: post.shops,
      }
    : EMPTY;

// Used to write a new post and to edit one. `mutation` is the create or update
// mutation; `onSubmit(payload)` must return its mutateAsync() promise.
export default function PostForm({ post, mutation, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toForm(post));
  const [shown, setShown] = useState(() => ({
    products: Boolean(post?.products.length),
    shops: Boolean(post?.shops.length),
    tags: Boolean(post?.tags.length),
  }));
  const [attempted, setAttempted] = useState(false);

  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const titleMissing = attempted && !form.title.trim();
  const bodyMissing = attempted && !form.description.trim();

  const submit = async (e) => {
    e.preventDefault();
    setAttempted(true);
    if (!form.title.trim() || !form.description.trim()) return;
    try {
      await onSubmit({
        title: form.title.trim(),
        description: form.description.trim(),
        tags: form.tags,
        productIds: form.products.map((p) => p.id),
        shopIds: form.shops.map((s) => s.id),
      });
      if (!post) {
        setForm(EMPTY);
        setShown({ products: false, shops: false, tags: false });
        setAttempted(false);
      }
    } catch {
      // mutation.error is shown below
    }
  };

  const toggle = (field, label) => (
    <ButtonBase
      type="button"
      aria-expanded={shown[field]}
      onClick={() => setShown((s) => ({ ...s, [field]: true }))}
      sx={{
        bgcolor: tints.vote,
        borderRadius: "5px",
        px: "10px",
        py: "6px",
        fontFamily: "inherit",
        fontSize: 11,
        fontWeight: 500,
        "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main" },
      }}
    >
      + {label}
    </ButtonBase>
  );

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <TextField
        fullWidth
        placeholder="Give your post a title"
        value={form.title}
        onChange={(e) => set("title")(e.target.value)}
        error={titleMissing}
        helperText={titleMissing ? "Add a title." : undefined}
        slotProps={{ htmlInput: { "aria-label": "Post title", maxLength: MAX_TITLE } }}
        sx={fieldSx}
      />
      <TextField
        fullWidth
        multiline
        minRows={2}
        maxRows={10}
        placeholder="Share a price find, ask a question, or add a local tip…"
        value={form.description}
        onChange={(e) => set("description")(e.target.value)}
        error={bodyMissing}
        helperText={bodyMissing ? "Write a message." : undefined}
        slotProps={{ htmlInput: { "aria-label": "Post message", maxLength: MAX_BODY } }}
        sx={fieldSx}
      />

      {shown.products && (
        <ProductPicker
          multiple
          placeholder="Search products to tag"
          value={form.products}
          onChange={(next) => set("products")(next.slice(0, MAX_LINKS))}
        />
      )}
      {shown.shops && (
        <ShopPicker
          multiple
          placeholder="Search shops to tag"
          value={form.shops}
          onChange={(next) => set("shops")(next.slice(0, MAX_LINKS))}
        />
      )}
      {shown.tags && (
        <Autocomplete
          multiple
          freeSolo
          autoSelect
          size="small"
          options={FLAIR_SUGGESTIONS}
          value={form.tags}
          onChange={(_, next) =>
            set("tags")(
              [...new Set(next.map((t) => t.trim().slice(0, MAX_TAG_LENGTH)).filter(Boolean))].slice(0, MAX_TAGS),
            )
          }
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder={form.tags.length ? "" : "Pick a flair or type your own"}
              slotProps={{
                ...params.slotProps,
                htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Flair" },
              }}
            />
          )}
          sx={fieldSx}
        />
      )}

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
        <Typography sx={{ fontSize: 11, fontWeight: 500, color: "text.secondary" }}>Tag a</Typography>
        {toggle("products", "Product")}
        {toggle("shops", "Shop")}
        {toggle("tags", "Flair")}
      </Box>

      {mutation.isError && <Alert severity="error">{mutation.error.message}</Alert>}

      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
        {onCancel && (
          <Button onClick={onCancel} sx={softButtonSx}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="contained" disabled={mutation.isPending} sx={primaryButtonSx}>
          {mutation.isPending ? "Saving…" : submitLabel}
        </Button>
      </Box>
    </Box>
  );
}
