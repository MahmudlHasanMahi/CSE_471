import { TextField } from "@mui/material";
import FieldLabel from "./FieldLabel";

export default function EmailField({
  id = "email",
  name = "email",
  label = "Email address",
  value,
  onChange,
  error,
  helperText,
  sx = { mb: 3 },
}) {
  return (
    <>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <TextField
        id={id}
        name={name}
        type="email"
        fullWidth
        value={value}
        onChange={onChange}
        error={Boolean(error)}
        helperText={helperText}
        autoComplete="email"
        placeholder="you@example.com"
        sx={sx}
      />
    </>
  );
}
