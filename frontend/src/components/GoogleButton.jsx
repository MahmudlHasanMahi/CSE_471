import { Button } from "@mui/material";
import { colors as C } from "../../theme";
import GoogleG from "./GoogleG";

export default function GoogleButton({ children, ...rest }) {
  return (
    <Button
      type="button"
      fullWidth
      variant="outlined"
      startIcon={<GoogleG />}
      sx={{
        height: 52,
        fontSize: 16,
        borderColor: C.border,
        "&:hover": { borderColor: "primary.main", bgcolor: "transparent" },
      }}
      {...rest}
    >
      {children}
    </Button>
  );
}
