import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
} from "@mui/material";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";

// Edit / delete menu, shown only on the viewer's own posts and comments.
// `remove` is the delete mutation and `removeArg` what it is called with.
export default function OwnerMenu({ kind, onEdit, remove, removeArg, onRemoved }) {
  const [anchor, setAnchor] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const close = () => {
    setConfirming(false);
    remove.reset();
  };

  const confirm = async () => {
    try {
      await remove.mutateAsync(removeArg);
      setConfirming(false);
      onRemoved?.();
    } catch {
      // the dialog shows remove.error
    }
  };

  return (
    <>
      <IconButton
        size="small"
        aria-label={`${kind} options`}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <MoreHorizIcon fontSize="small" />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            onEdit();
          }}
        >
          Edit
        </MenuItem>
        <MenuItem
          onClick={() => {
            setAnchor(null);
            setConfirming(true);
          }}
        >
          Delete
        </MenuItem>
      </Menu>
      <Dialog open={confirming} onClose={close}>
        <DialogTitle>Delete this {kind.toLowerCase()}?</DialogTitle>
        <DialogContent>
          This cannot be undone.
          {remove.isError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {remove.error.message}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>Cancel</Button>
          <Button variant="contained" onClick={confirm} disabled={remove.isPending}>
            {remove.isPending ? "Deleting…" : "Delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
