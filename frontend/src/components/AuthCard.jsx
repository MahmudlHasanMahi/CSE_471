import { Paper, Typography } from "@mui/material";

export default function AuthCard({ title, subtitle, onSubmit, children }) {
  return (
    <Paper
      component="form"
      noValidate
      onSubmit={onSubmit}
      elevation={0}
      sx={{
        width: "100%",
        boxSizing: "border-box",
        p: { xs: 3, sm: 5 },
        borderRadius: "20px",
        boxShadow: "0 12px 40px rgba(94,39,80,.10)",
      }}
    >
      <Typography
        component="h2"
        sx={{ fontSize: 34, fontWeight: 800, lineHeight: 1.2 }}
      >
        {title}
      </Typography>
      <Typography sx={{ color: "text.secondary", mt: 1, mb: 4 }}>
        {subtitle}
      </Typography>
      {children}
    </Paper>
  );
}
