import { Typography } from "@mui/material";

export default function FieldLabel({ htmlFor, children }) {
  return (
    <Typography
      component="label"
      htmlFor={htmlFor}
      sx={{ display: "block", fontWeight: 700, fontSize: 14, mb: 1 }}
    >
      {children}
    </Typography>
  );
}
