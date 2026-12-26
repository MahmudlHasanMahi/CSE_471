import { Box, ButtonBase, Snackbar, Typography } from "@mui/material";
import { tints } from "./helpers";

function Arrow({ label, symbol, active, disabled, onClick }) {
  return (
    <ButtonBase
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      sx={{
        width: 30,
        height: 28,
        borderRadius: "14px",
        fontFamily: "inherit",
        fontSize: 16,
        fontWeight: active ? 700 : 500,
        color: active ? "primary.contrastText" : "primary.main",
        bgcolor: active ? "primary.main" : "transparent",
        "&:hover": { bgcolor: active ? "primary.dark" : "action.hover" },
        "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main" },
      }}
    >
      {symbol}
    </ButtonBase>
  );
}

// `vote` is useVoteComPost() or useVoteComment(); `ids` is what it needs to
// know which item to vote on. Voting the same way twice removes the vote.
export default function VoteControl({ item, vote, ids, vertical = false }) {
  const send = (type) => vote.mutate({ ...ids, type });

  return (
    <Box
      sx={{
        display: "inline-flex",
        flexDirection: vertical ? "column" : "row",
        alignItems: "center",
        alignSelf: "flex-start",
        flexShrink: 0,
        gap: "3px",
        p: "4px",
        bgcolor: tints.vote,
        borderRadius: vertical ? "8px" : "18px",
      }}
    >
      <Arrow
        label="Upvote"
        symbol="↑"
        active={item.userVote === "UP"}
        disabled={vote.isPending}
        onClick={() => send("UP")}
      />
      <Typography
        aria-label="Score"
        sx={{ fontSize: vertical ? 15 : 13, fontWeight: 600, minWidth: 20, textAlign: "center" }}
      >
        {item.upvotes - item.downvotes}
      </Typography>
      <Arrow
        label="Downvote"
        symbol="↓"
        active={item.userVote === "DOWN"}
        disabled={vote.isPending}
        onClick={() => send("DOWN")}
      />
      <Snackbar
        open={vote.isError}
        autoHideDuration={4000}
        onClose={() => vote.reset()}
        message={vote.error?.message}
      />
    </Box>
  );
}
