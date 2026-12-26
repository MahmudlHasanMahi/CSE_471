import { useEffect, useRef, useState } from "react";
import { Box, Button, Divider, MenuItem, Select, Skeleton, Typography } from "@mui/material";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  useComPost,
  useCommunityStats,
  useCreateComment,
  useInfiniteComments,
  useVoteComPost,
} from "../../api/community.api";
import CommentForm from "./CommentForm";
import { CommentItem } from "./CommentThread";
import { PostOwnerMenu, ShareButton } from "./PostActions";
import VoteControl from "./VoteControl";
import { JoinCard, RecentPosts, TrendingGlobal } from "./Sidebar";
import { Breadcrumbs, EmptyNote, Flairs, LinkedChips, LoadError, LoadMore, PageShell, UserAvatar } from "./parts";
import { cardSx, flattenPages, plural, timeAgo, tints, useSectionRoot } from "./helpers";

const COMMENT_SORTS = { best: "Best", newest: "Newest", oldest: "Oldest" };

function FullPost({ post, viewerId, onDeleted }) {
  const vote = useVoteComPost();

  return (
    <Box component="article" sx={{ ...cardSx, p: { xs: "18px", sm: "28px" }, display: "flex", flexDirection: "column", gap: "18px" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <UserAvatar user={post.user} size={36} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{post.user.name}</Typography>
          <Typography sx={{ fontSize: 11, color: "text.secondary" }}>{timeAgo(post.createdAt)}</Typography>
        </Box>
        <Flairs tags={post.tags} />
      </Box>
      <Typography component="h1" sx={{ fontSize: { xs: 22, sm: 27 }, fontWeight: 600, lineHeight: 1.5, overflowWrap: "anywhere" }}>
        {post.title}
      </Typography>
      <LinkedChips products={post.products} shops={post.shops} bgcolor={tints.cream} />
      <Typography sx={{ fontSize: 15, lineHeight: "23px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {post.description}
      </Typography>
      <Divider />
      <Box sx={{ display: "flex", alignItems: "center", gap: "20px" }}>
        <VoteControl item={post} vote={vote} ids={{ postId: post.id }} />
        <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{plural(post._count.comments, "comment")}</Typography>
        <ShareButton postId={post.id} />
        {post.userId === viewerId && (
          <Box sx={{ ml: "auto" }}>
            <PostOwnerMenu post={post} onDeleted={onDeleted} />
          </Box>
        )}
      </Box>
    </Box>
  );
}

function Discussion({ post, viewerId }) {
  const [sort, setSort] = useState("best");
  const create = useCreateComment();
  const comments = useInfiniteComments(post.id, { sort, limit: 20 });
  const list = flattenPages(comments.data, "comments");
  const composer = useRef(null);
  const { hash } = useLocation();

  // "Reply" on a feed card lands on the comment box
  useEffect(() => {
    if (hash !== "#reply") return;
    composer.current?.scrollIntoView({ block: "center" });
    composer.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [hash]);

  return (
    <>
      <Box ref={composer} sx={{ ...cardSx, p: "24px", display: "flex", flexDirection: "column", gap: "14px" }}>
        <Typography component="h2" sx={{ fontSize: 18, fontWeight: 600 }}>
          Join the discussion
        </Typography>
        <CommentForm
          label="Your comment"
          placeholder="What are your thoughts?"
          hint="Keep it helpful and respectful."
          submitLabel="Post comment"
          mutation={create}
          onSubmit={(content) => create.mutateAsync({ postId: post.id, content })}
        />
      </Box>

      <Box component="section" sx={{ ...cardSx, p: "24px", display: "flex", flexDirection: "column", gap: "22px" }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          <Typography component="h2" sx={{ fontSize: 19, fontWeight: 600 }}>
            Comments ({post._count.comments})
          </Typography>
          <Select
            size="small"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            inputProps={{ "aria-label": "Sort comments" }}
            renderValue={(value) => `Sort: ${COMMENT_SORTS[value]}`}
            sx={{ height: 38, minWidth: 160, fontSize: 13, fontWeight: 600, bgcolor: "background.default", "& fieldset": { border: 0 } }}
          >
            {Object.entries(COMMENT_SORTS).map(([value, label]) => (
              <MenuItem key={value} value={value} sx={{ fontSize: 13 }}>
                {label}
              </MenuItem>
            ))}
          </Select>
        </Box>
        <Divider />
        {comments.isError && <LoadError query={comments} />}
        {comments.isLoading && <Skeleton variant="rounded" height={90} />}
        {comments.isSuccess && list.length === 0 && <EmptyNote>No comments yet. Be the first.</EmptyNote>}
        {list.map((comment) => (
          <CommentItem key={comment.id} post={post} comment={comment} viewerId={viewerId} />
        ))}
        <LoadMore query={comments} label="Load more comments" />
      </Box>
    </>
  );
}

export default function PostDiscussion() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const { key, hash } = useLocation();
  const root = useSectionRoot();
  const post = useComPost(postId);
  const viewerId = useCommunityStats().data?.userId;

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [postId, hash]);

  // Back keeps the feed's filters; a shared link has no history to go back to
  const back = () => (key === "default" ? navigate(root) : navigate(-1));

  return (
    <PageShell>
      <Breadcrumbs trail={["Community"]} current="Post discussion" />
      <Button onClick={back} sx={{ mt: 1, mb: 1.5, px: 0, fontSize: 13 }}>
        ← Back to community
      </Button>
      <Box sx={{ display: "grid", gap: "24px", alignItems: "start", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 288px" } }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {post.isLoading && <Skeleton variant="rounded" height={280} />}
          {post.isError && <LoadError query={post} />}
          {post.data && (
            // keyed so drafts and the sort choice don't carry to another post
            <Box key={post.data.id} sx={{ display: "contents" }}>
              <FullPost post={post.data} viewerId={viewerId} onDeleted={() => navigate(root, { replace: true })} />
              <Discussion post={post.data} viewerId={viewerId} />
            </Box>
          )}
        </Box>
        <Box component="aside" sx={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <JoinCard />
          <TrendingGlobal />
          <RecentPosts />
        </Box>
      </Box>
    </PageShell>
  );
}
