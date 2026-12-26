import { useState } from "react";
import { Alert, Box, Button, TextField, Typography } from "@mui/material";
import { fieldSx, primaryButtonSx, softButtonSx } from "./helpers";

const MAX_CONTENT = 5000;

// For new comments, replies and edits. `onSubmit(content)` returns the
// mutateAsync() promise of `mutation`.
export default function CommentForm({
  initial = "",
  label,
  placeholder,
  hint,
  submitLabel,
  mutation,
  onSubmit,
  onCancel,
  autoFocus,
}) {
  const [text, setText] = useState(initial);

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      await onSubmit(text.trim());
      setText("");
    } catch {
      // mutation.error is shown below
    }
  };

  return (
    <Box component="form" onSubmit={submit} sx={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
      <TextField
        fullWidth
        multiline
        minRows={3}
        maxRows={12}
        autoFocus={autoFocus}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={placeholder}
        slotProps={{ htmlInput: { "aria-label": label, maxLength: MAX_CONTENT } }}
        sx={fieldSx}
      />
      {mutation.isError && <Alert severity="error">{mutation.error.message}</Alert>}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px" }}>
        {hint && (
          <Typography sx={{ flex: 1, fontSize: 12, color: "text.secondary" }}>{hint}</Typography>
        )}
        <Button
          onClick={() => {
            setText(initial);
            mutation.reset();
            onCancel?.();
          }}
          sx={softButtonSx}
        >
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={!text.trim() || mutation.isPending} sx={primaryButtonSx}>
          {mutation.isPending ? "Saving…" : submitLabel}
        </Button>
      </Box>
    </Box>
  );
}
