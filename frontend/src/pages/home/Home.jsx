import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import { useLogout } from "../../api/auth.api";
import { useRequireAuth } from "../../api/session";
import RouteLoader from "../../components/RouteLoader";

export default function Home() {
  const session = useRequireAuth();
  const logout = useLogout();

  if (session.isLoading || session.isError || !session.data) {
    return <RouteLoader />;
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        bgcolor: "background.default",
        p: 3,
      }}
    >
      <Paper sx={{ p: 5, borderRadius: 4, maxWidth: 560, width: "100%" }}>
        <Stack spacing={2}>
          <Typography variant="h4" sx={{ fontWeight: 800 }}>
            Welcome home, {session.data.name}
          </Typography>
          <Typography color="text.secondary">{session.data.email}</Typography>
          <Button
            variant="contained"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            sx={{ alignSelf: "flex-start" }}
          >
            {logout.isPending ? "Logging out..." : "Log out"}
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
}
