import { Box, Divider, Link, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useVoteComPost } from "../../api/community.api";
import VoteControl from "./VoteControl";
import { Flairs, LinkedChips, UserAvatar } from "./parts";
import { PostOwnerMenu, ShareButton } from "./PostActions";
import { cardSx, plural, postPath, timeAgo, tints, useSectionRoot } from "./helpers";

const actionSx = { fontSize: 12, fontWeight: 600, color: "primary.main" };

function Title({ post, size }) {
  const root = useSectionRoot();
  return (
    <Link
      component={RouterLink}
      to={postPath(post.id, root)}
      sx={{
        fontSize: size,
        fontWeight: 600,
        lineHeight: 1.5,
        overflowWrap: "anywhere",
        // stretches the link over the whole card
        "&::after": { content: '""', position: "absolute", inset: 0 },
      }}
    >
      {post.title}
    </Link>
  );
}

const Excerpt = ({ text }) => (
  <Typography
    sx={{
      fontSize: 13,
      lineHeight: "20px",
      overflowWrap: "anywhere",
      display: "-webkit-box",
      WebkitLineClamp: 3,
      WebkitBoxOrient: "vertical",
      overflow: "hidden",
    }}
  >
    {text}
  </Typography>
);

// Anything clickable must sit above the stretched title link
const above = { position: "relative", zIndex: 1 };

// Feed card: votes on the left
export function PostCard({ post, viewerId }) {
  const vote = useVoteComPost();
  const root = useSectionRoot();

  return (
    <Box component="article" sx={{ ...cardSx, position: "relative", display: "flex", gap: "16px" }}>
      <Box sx={{ ...above, alignSelf: "flex-start" }}>
        <VoteControl vertical item={post} vote={vote} ids={{ postId: post.id }} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: "12px" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography sx={{ flex: 1, fontSize: 11, fontWeight: 500, color: "text.secondary" }}>
            {post.user.name} · {timeAgo(post.createdAt)}
          </Typography>
          <Flairs tags={post.tags} />
        </Box>
        <Title post={post} size={18} />
        <LinkedChips products={post.products} shops={post.shops} muted />
        <Excerpt text={post.description} />
        <Box sx={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <Typography sx={actionSx}>{plural(post._count.comments, "comment")}</Typography>
          <Link
            component={RouterLink}
            to={`${postPath(post.id, root)}#reply`}
            sx={{ ...above, fontSize: 12, fontWeight: 500, color: "text.secondary" }}
          >
            Reply
          </Link>
          {post.userId === viewerId && (
            <Box sx={{ ...above, ml: "auto", my: "-6px" }}>
              <PostOwnerMenu post={post} />
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

// Profile card: author on top, votes underneath
export function ProfilePostCard({ post, viewerId }) {
  const vote = useVoteComPost();

  return (
    <Box
      component="article"
      sx={{ ...cardSx, position: "relative", display: "flex", flexDirection: "column", gap: "14px" }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <UserAvatar user={post.user} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{post.user.name}</Typography>
          <Typography sx={{ fontSize: 10, color: "text.secondary" }}>{timeAgo(post.createdAt)}</Typography>
        </Box>
        <Flairs tags={post.tags} />
      </Box>
      <Title post={post} size={19} />
      <LinkedChips products={post.products} shops={post.shops} bgcolor={tints.cream} />
      <Excerpt text={post.description} />
      <Divider />
      <Box sx={{ display: "flex", alignItems: "center", gap: "18px" }}>
        <Box sx={above}>
          <VoteControl item={post} vote={vote} ids={{ postId: post.id }} />
        </Box>
        <Typography sx={actionSx}>{plural(post._count.comments, "comment")}</Typography>
        <Box sx={above}>
          <ShareButton postId={post.id} />
        </Box>
        {post.userId === viewerId && (
          <Box sx={{ ...above, ml: "auto" }}>
            <PostOwnerMenu post={post} />
          </Box>
        )}
      </Box>
    </Box>
  );
}
