import { Alert, Box, Button, Container, Paper, Stack, Typography } from "@mui/material";
import { Link, Route, Routes } from "react-router-dom";
import { useLogout } from "../../api/auth.api";
import { useRequireAuth } from "../../api/session";
import RouteLoader from "../../components/RouteLoader";
import AdminCatalog from "./catalog/AdminCatalog";

export default function Home() {
  const session = useRequireAuth();

  if (session.isLoading || session.isError || !session.data) {
    return <RouteLoader />;
  }

  const isAdmin = session.data.role === "admin";
  return (
    <Routes>
      <Route
        path="/home/catalog"
        element={isAdmin ? <AdminCatalog /> : (
          <Container sx={{ py: 4 }}>
            <Alert severity="error">Administrator access is required to manage the catalog.</Alert>
            <Button component={Link} to="/home/" sx={{ mt: 2 }}>Back to home</Button>
          </Container>
        )}
      />
      <Route path="*" element={<HomeLanding profile={session.data} isAdmin={isAdmin} />} />
    </Routes>
  );
}

function HomeLanding({ profile, isAdmin }) {
  const logout = useLogout();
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
            Welcome home, {profile.name}
          </Typography>
          <Typography color="text.secondary">{profile.email}</Typography>
          {isAdmin && (
            <Button component={Link} to="/home/catalog" variant="outlined" sx={{ alignSelf: "flex-start" }}>
              Manage catalog
            </Button>
          )}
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
