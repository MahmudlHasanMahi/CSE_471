import { createTheme } from "@mui/material/styles";

export const colors = {
  plum: "#5E2750",
  plumDark: "#4A1D3E",
  plumSoft: "#8A6483",
  yellow: "#FFCB47",
  yellowDark: "#F5BE30",
  bg: "#FDF9F6",
  surface: "#FFFDFB",
  blush: "#F7E9EC",
  border: "#D9C8D3",
  hairline: "#EADFE6",
  
};

const theme = createTheme({
  palette: {
    primary: { main: colors.plum, dark: colors.plumDark, contrastText: "#fff" },
    secondary: {
      main: colors.yellow,
      dark: colors.yellowDark,
      contrastText: colors.plum,
    },
    background: { default: colors.bg, paper: colors.surface },
    text: { primary: colors.plum, secondary: colors.plumSoft },
    divider: colors.hairline,
  },
  typography: {
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
    button: { textTransform: "none", fontWeight: 600 },
  },
  shape: { borderRadius: 12 },
  components: {
    // Resets Vite/CRA starter styles (body { display:flex; place-items:center }, #root { padding; max-width })
    // that otherwise push the layout out of alignment.
    MuiCssBaseline: {
      styleOverrides: {
        "html, body, #root": { width: "100%", minHeight: "100%" },
        body: { display: "block", margin: 0, minWidth: 320 },
        "#root": { maxWidth: "none", margin: 0, padding: 0, textAlign: "left" },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 10 } },
    },
    MuiLink: {
      defaultProps: { underline: "none" },
      styleOverrides: { root: { color: colors.plum } },
    },
    MuiChip: {
      styleOverrides: { root: { fontWeight: 600 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          height: 52,
          borderRadius: 10,
          backgroundColor: colors.surface,
          "& fieldset": { borderColor: colors.border },
          "&:hover fieldset": { borderColor: colors.plumSoft },
          "&.Mui-focused fieldset": {
            borderColor: colors.plum,
            borderWidth: 2,
          },
        },
        input: { "&::placeholder": { color: colors.plumSoft, opacity: 0.8 } },
      },
    },
  },
});

export default theme;
