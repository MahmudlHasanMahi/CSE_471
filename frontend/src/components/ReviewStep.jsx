import { Box, Button, Divider, Paper, Typography } from "@mui/material";
import Alert from "@mui/material/Alert";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CircularProgress from "@mui/material/CircularProgress";

// sections: [{ title, step, rows: [[label, value], ...] }]
// onEdit(step) jumps back to that step
export default function ReviewStep({
  sections,
  onEdit,
  onBack,
  onSubmit,
  submitting = false,
  error,
}) {
  return (
    <>
      <Paper variant="outlined">
        {/* Card header */}
        <Box sx={{ p: 3 }}>
          <Typography variant="h6" fontWeight={700}>
            Review & submit
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Check everything below before posting.
          </Typography>
        </Box>
        <Divider />

        <Box sx={{ p: 3, display: "grid", gap: 3 }}>
          {sections.map(({ title, step, rows }) => (
            <Box key={title}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  mb: 0.5,
                }}
              >
                <Typography fontWeight={700} fontSize={17}>
                  {title}
                </Typography>
                <Button size="small" onClick={() => onEdit(step)}>
                  Edit
                </Button>
              </Box>

              {rows.map(([label, value]) => (
                <Box key={label}>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 3,
                      py: 1.5,
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      textAlign="right"
                    >
                      {value}
                    </Typography>
                  </Box>
                  <Divider />
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      </Paper>

      {/* Actions */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5 }}>
        <Button
          variant="outlined"
          startIcon={<ArrowBackIcon />}
          onClick={onBack}
          disabled={submitting}
          sx={{
            height: 44,
            color: "primary.main",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          Back
        </Button>
        <Button
          variant="contained"
          onClick={onSubmit}
          disabled={submitting}
          startIcon={
            submitting ? (
              <CircularProgress size={16} color="inherit" />
            ) : undefined
          }
          sx={{ height: 44 }}
        >
          {submitting ? "Submitting…" : "Submit post"}
        </Button>
      </Box>
    </>
  );
}
