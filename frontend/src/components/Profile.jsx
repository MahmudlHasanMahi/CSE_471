import { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  Avatar,
  Box,
  Button,
  Divider,
  ListItemIcon,
  Menu,
  MenuItem,
  Typography,
} from "@mui/material";
import LogoutIcon from "@mui/icons-material/Logout";
import PreviewIcon from '@mui/icons-material/Preview';
import { useProfile } from "../api/user.api";
import { useLogout } from "../api/auth.api";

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
  const logout = useLogout();
  const [anchorEl, setAnchorEl] = useState(null);
  const menuOpen = Boolean(anchorEl);

  const handleOpen = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);
  const handleLogout = () => {
    handleClose();
    logout.mutate();
  };

  const name = profile?.name ?? "Account";

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Button
        variant="contained"
        onClick={handleOpen}
        aria-haspopup="menu"
        aria-expanded={menuOpen ? "true" : undefined}
        aria-controls={menuOpen ? "profile-menu" : undefined}
        disabled={logout.isPending}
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
        {isLoading ? "Loading..." : logout.isPending ? "Logging out..." : name}
      </Button>

      <Menu
        id="profile-menu"
        anchorEl={anchorEl}
        open={menuOpen}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 1, minWidth: 200 } } }}
      >
        <Box sx={{ px: 2, py: 1 }}>
          <Typography variant="body2" fontWeight={700} noWrap>
            {name}
          </Typography>
          {profile?.email && (
            <Typography variant="caption" color="text.secondary" noWrap>
              {profile.email}
            </Typography>
          )}
        </Box>
        <Divider />
        <MenuItem
          component={NavLink}
          to="community/watch"
          onClick={handleClose}
          aria-label="Watch List"
        >
          <ListItemIcon>
            <PreviewIcon fontSize="small" />
          </ListItemIcon>
          Watch List
        </MenuItem>
        <MenuItem onClick={handleLogout} disabled={logout.isPending}>
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          {logout.isPending ? "Logging out..." : "Log out"}
        </MenuItem>
      </Menu>
    </Box>
  );
};
