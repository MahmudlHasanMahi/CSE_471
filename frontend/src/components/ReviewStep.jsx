import { Box, Button, Divider, Paper, Typography } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";

// sections: [{ title, step, rows: [[label, value], ...] }]
// onEdit(step) jumps back to that step
export default function ReviewStep({ sections, onEdit, onBack, onSubmit }) {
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
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5 }}>
        <Button
          variant="outlined"
          startIcon={<ArrowBackIcon />}
          onClick={onBack}
          sx={{
            height: 44,
            color: "primary.main",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          Back
        </Button>
        <Button variant="contained" onClick={onSubmit} sx={{ height: 44 }}>
          Submit post
        </Button>
      </Box>
    </>
  );
}
