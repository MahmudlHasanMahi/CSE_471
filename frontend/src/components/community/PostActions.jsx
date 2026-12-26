import { useState } from "react";
import { ButtonBase, Dialog, DialogContent, DialogTitle } from "@mui/material";
import { useDeleteComPost, useUpdateComPost } from "../../api/community.api";
import OwnerMenu from "./OwnerMenu";
import PostForm from "./PostForm";
import { postPath, useSectionRoot } from "./helpers";

export function ShareButton({ postId }) {
  const [copied, setCopied] = useState(false);
  const root = useSectionRoot();

  const share = async () => {
    const url = `${window.location.origin}${postPath(postId, root)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard is unavailable on plain http: let the user copy it
      window.prompt("Copy this link", url);
    }
  };

  return (
    <ButtonBase
      onClick={share}
      sx={{ fontFamily: "inherit", fontSize: 12, fontWeight: 500, color: "text.secondary" }}
    >
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </ButtonBase>
  );
}

// ⋯ menu with the edit dialog, for the viewer's own post
export function PostOwnerMenu({ post, onDeleted }) {
  const [editing, setEditing] = useState(false);
  const update = useUpdateComPost();
  const remove = useDeleteComPost();

  const close = () => {
    setEditing(false);
    update.reset();
  };

  return (
    <>
      <OwnerMenu
        kind="Post"
        onEdit={() => setEditing(true)}
        remove={remove}
        removeArg={post.id}
        onRemoved={onDeleted}
      />
      <Dialog open={editing} onClose={close} fullWidth maxWidth="sm">
        <DialogTitle>Edit post</DialogTitle>
        <DialogContent>
          <PostForm
            post={post}
            mutation={update}
            submitLabel="Save changes"
            onCancel={close}
            onSubmit={async (payload) => {
              await update.mutateAsync({ postId: post.id, ...payload });
              close();
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
