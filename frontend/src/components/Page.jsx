import { Box } from "@mui/material";

/* One shared container so header, content and footer share the same left/right edges */
export default function Page({ children, sx, ...rest }) {
  return (
    <Box
      sx={{
        width: "100%",
        maxWidth: 1320,
        mx: "auto",
        px: { xs: 2, sm: 4, md: 6 },
        boxSizing: "border-box",
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Box>
  );
}
