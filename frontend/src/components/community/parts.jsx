import { Alert, Avatar, Box, Button, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { flairColor, initials, tints, useSectionRoot } from "./helpers";

export function UserAvatar({ user, size = 30, bgcolor = tints.cream }) {
  return (
    <Avatar
      src={user?.avatarUrl ?? undefined}
      alt=""
      sx={{
        width: size,
        height: size,
        bgcolor,
        color: "primary.main",
        fontSize: size / 3,
        fontWeight: 600,
      }}
    >
      {initials(user?.name)}
    </Avatar>
  );
}

export function Badge({ children, bgcolor = tints.chip, muted = false }) {
  return (
    <Box
      component="span"
      sx={{
        bgcolor,
        color: muted ? "text.secondary" : "primary.main",
        borderRadius: "4px",
        px: "8px",
        py: "3px",
        fontSize: 11,
        fontWeight: 500,
        lineHeight: "17px",
        overflowWrap: "anywhere",
      }}
    >
      {children}
    </Box>
  );
}

export function Flairs({ tags }) {
  if (!tags?.length) return null;
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
      {tags.map((tag) => (
        <Badge key={tag} bgcolor={flairColor(tag)}>
          {tag}
        </Badge>
      ))}
    </Box>
  );
}

// The products and shops linked to a post or comment
export function LinkedChips({ products, shops, bgcolor, muted }) {
  if (!products?.length && !shops?.length) return null;
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
      {products?.map((p) => (
        <Badge key={p.id} bgcolor={bgcolor} muted={muted}>
          Product · {p.name}
        </Badge>
      ))}
      {shops?.map((s) => (
        <Badge key={s.id} bgcolor={bgcolor} muted={muted}>
          Shop · {s.name}
        </Badge>
      ))}
    </Box>
  );
}

export function Breadcrumbs({ trail = [], current }) {
  const root = useSectionRoot();
  return (
    <Typography
      component="nav"
      aria-label="Breadcrumb"
      sx={{ fontSize: 12, color: "text.secondary" }}
    >
      {["Home", ...trail].map((label) => (
        <span key={label}>
          {label === "Community" ? (
            <Link component={RouterLink} to={root} color="inherit">
              {label}
            </Link>
          ) : (
            label
          )}
          &nbsp;&nbsp;/&nbsp;&nbsp;
        </span>
      ))}
      <span aria-current="page">{current}</span>
    </Typography>
  );
}

export function PageShell({ children }) {
  return (
    <Box
      component="main"
      sx={{ maxWidth: 1280, mx: "auto", px: { xs: 2, md: "40px" }, py: "32px" }}
    >
      {children}
    </Box>
  );
}

export function LoadError({ query }) {
  return (
    <Alert
      severity="error"
      action={<Button onClick={() => query.refetch()}>Retry</Button>}
    >
      {query.error.message}
    </Alert>
  );
}

export function EmptyNote({ children }) {
  return (
    <Typography
      sx={{ py: 5, textAlign: "center", color: "text.secondary", fontSize: 14 }}
    >
      {children}
    </Typography>
  );
}

export function LoadMore({ query, label }) {
  if (!query.hasNextPage) return null;
  return (
    <Box sx={{ display: "flex", justifyContent: "center", pt: "6px" }}>
      <Button
        variant="outlined"
        onClick={() => query.fetchNextPage()}
        disabled={query.isFetchingNextPage}
        sx={{
          borderColor: "divider",
          bgcolor: "background.paper",
          borderRadius: "6px",
          fontSize: 12,
          px: 3,
        }}
      >
        {query.isFetchingNextPage ? "Loading…" : label}
      </Button>
    </Box>
  );
}
