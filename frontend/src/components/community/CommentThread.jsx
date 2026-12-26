import { useState } from "react";
import { Box, ButtonBase, Skeleton, Typography } from "@mui/material";
import {
  useCreateComment,
  useDeleteComment,
  useInfiniteComments,
  useUpdateComment,
  useVoteComment,
} from "../../api/community.api";
import CommentForm from "./CommentForm";
import OwnerMenu from "./OwnerMenu";
import VoteControl from "./VoteControl";
import { Badge, LinkedChips, LoadError, LoadMore, UserAvatar } from "./parts";
import { flattenPages, plural, timeAgo, tints } from "./helpers";

const AUTO_OPEN_DEPTH = 3; // deeper replies wait behind a button
const MAX_INDENT_DEPTH = 4; // and past this they stop moving right

const textButtonSx = { fontFamily: "inherit", fontSize: 13, fontWeight: 600, color: "primary.main" };

function Replies({ post, parentId, viewerId, depth }) {
  const query = useInfiniteComments(post.id, { parentId, sort: "oldest", limit: 10 });

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: "20px",
        ...(depth <= MAX_INDENT_DEPTH && {
          borderLeft: "2px solid",
          borderColor: "divider",
          pl: { xs: "10px", sm: "18px" },
        }),
      }}
    >
      {query.isError && <LoadError query={query} />}
      {query.isLoading && <Skeleton variant="rounded" height={60} />}
      {flattenPages(query.data, "comments").map((reply) => (
        <CommentItem key={reply.id} post={post} comment={reply} viewerId={viewerId} depth={depth} />
      ))}
      <LoadMore query={query} label="Load more replies" />
    </Box>
  );
}

export function CommentItem({ post, comment, viewerId, depth = 0 }) {
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(depth < AUTO_OPEN_DEPTH);
  const vote = useVoteComment();
  const create = useCreateComment();
  const update = useUpdateComment();
  const remove = useDeleteComment();

  const deleted = Boolean(comment.deletedAt);
  const replyCount = comment._count.replies;
  // A deleted comment only matters while it holds a thread together
  if (deleted && replyCount === 0) return null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 }}>
      {deleted ? (
        <Typography sx={{ fontSize: 13, fontStyle: "italic", color: "text.secondary" }}>
          Comment deleted
        </Typography>
      ) : (
        <>
          <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
            <UserAvatar user={comment.user} bgcolor={tints.vote} />
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{comment.user.name}</Typography>
            {comment.userId === post.userId && <Badge bgcolor={tints.cream}>OP</Badge>}
            <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
              · {timeAgo(comment.createdAt)}
            </Typography>
          </Box>

          {editing ? (
            <CommentForm
              autoFocus
              initial={comment.content}
              label="Edit comment"
              submitLabel="Save"
              mutation={update}
              onCancel={() => setEditing(false)}
              onSubmit={async (content) => {
                await update.mutateAsync({ commentId: comment.id, content });
                setEditing(false);
              }}
            />
          ) : (
            <Typography sx={{ fontSize: 14, lineHeight: "21px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              {comment.content}
            </Typography>
          )}
          <LinkedChips products={comment.products} shops={comment.shops} />

          <Box sx={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <VoteControl item={comment} vote={vote} ids={{ commentId: comment.id }} />
            <ButtonBase aria-expanded={replying} onClick={() => setReplying((v) => !v)} sx={textButtonSx}>
              Reply
            </ButtonBase>
            {comment.userId === viewerId && (
              <OwnerMenu
                kind="Comment"
                onEdit={() => setEditing(true)}
                remove={remove}
                removeArg={{ commentId: comment.id, postId: post.id }}
              />
            )}
          </Box>
        </>
      )}

      {replying && !deleted && (
        <CommentForm
          autoFocus
          label="Your reply"
          placeholder={`Reply to ${comment.user.name}`}
          submitLabel="Post reply"
          mutation={create}
          onCancel={() => setReplying(false)}
          onSubmit={async (content) => {
            await create.mutateAsync({ postId: post.id, parentId: comment.id, content });
            setReplying(false);
            setExpanded(true);
          }}
        />
      )}

      {replyCount > 0 &&
        (expanded ? (
          <Replies post={post} parentId={comment.id} viewerId={viewerId} depth={depth + 1} />
        ) : (
          <ButtonBase onClick={() => setExpanded(true)} sx={{ ...textButtonSx, alignSelf: "flex-start" }}>
            Show {plural(replyCount, "reply")}
          </ButtonBase>
        ))}
    </Box>
  );
}
