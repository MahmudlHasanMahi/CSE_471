import { Button, InputAdornment, TextField } from "@mui/material";
import FieldLabel from "./FieldLabel";

export default function PasswordField({
  id,
  name,
  label,
  value,
  onChange,
  error,
  helperText,
  autoComplete,
  placeholder,
  show,
  onToggleShow,
  sx,
}) {
  return (
    <>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <TextField
        id={id}
        name={name}
        type={show ? "text" : "password"}
        fullWidth
        value={value}
        onChange={onChange}
        error={Boolean(error)}
        helperText={helperText}
        autoComplete={autoComplete}
        placeholder={placeholder}
        sx={sx}
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <Button
                type="button"
                onClick={onToggleShow}
                sx={{ minWidth: 0, fontWeight: 700 }}
              >
                {show ? "Hide" : "Show"}
              </Button>
            </InputAdornment>
          ),
        }}
      />
    </>
  );
}
