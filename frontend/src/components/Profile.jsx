import { Box, Avatar, Button } from "@mui/material";
import { useProfile } from "../api/user.api";

function initials(name) {
  if (!name) return "?";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export const Profile = () => {
  const { data: profile, isLoading } = useProfile();

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Button
        variant="contained"
        sx={{ height: 46, px: 2.5, borderRadius: 1 }}
        startIcon={
          <Avatar
            src={profile?.avatarUrl ?? undefined}
            sx={{
              width: 30,
              height: 30,
              bgcolor: "secondary.main",
              color: "primary.main",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {initials(profile?.name)}
          </Avatar>
        }
      >
        {isLoading ? "Loading..." : (profile?.name ?? "Account")}
      </Button>
    </Box>
  );
};
