import { Box, Button, Link, Skeleton, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { useComPosts, useCommunityStats } from "../../api/community.api";
import { cardSx, plural, postPath, primaryButtonSx, timeAgo, tints, useSectionRoot } from "./helpers";

export function PointsCard() {
  const stats = useCommunityStats();
  const root = useSectionRoot();

  return (
    <Box sx={{ ...cardSx, display: "flex", flexDirection: "column", gap: "16px" }}>
      <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Total Points</Typography>
      <Typography sx={{ fontSize: 36, fontWeight: 600, lineHeight: "52px" }}>
        {stats.data ? stats.data.points.toLocaleString("en-US") : "—"}
      </Typography>
      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
        See your contributions and activity in the community.
      </Typography>
      <Button component={RouterLink} to={`${root}/profile?tab=posts`} variant="contained" sx={{ ...primaryButtonSx, height: 40 }}>
        View community profile →
      </Button>
    </Box>
  );
}

export function JoinCard() {
  const root = useSectionRoot();
  return (
    <Box sx={{ ...cardSx, bgcolor: tints.cream, display: "flex", flexDirection: "column", gap: "16px" }}>
      <Typography sx={{ fontSize: 20, fontWeight: 600, lineHeight: "30px" }}>
        A little local knowledge goes a long way.
      </Typography>
      <Typography sx={{ fontSize: 13, lineHeight: "20px", color: "text.secondary" }}>
        Found a better price? Know when fresh stock arrives? Help your neighbours shop smarter.
      </Typography>
      <Link component={RouterLink} to={root} sx={{ fontSize: 13, fontWeight: 600 }}>
        Start a conversation →
      </Link>
    </Box>
  );
}

function PostList({ title, params, meta, emptyText }) {
  const query = useComPosts(params);
  const root = useSectionRoot();
  const posts = query.data?.posts ?? [];

  return (
    <Box sx={cardSx}>
      <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, mb: "14px" }}>
        {title}
      </Typography>
      {query.isLoading && <Skeleton variant="rounded" height={120} />}
      {query.isError && (
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{query.error.message}</Typography>
      )}
      {query.isSuccess && posts.length === 0 && (
        <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{emptyText}</Typography>
      )}
      {posts.map((post) => (
        <Box
          key={post.id}
          sx={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            gap: "5px",
            "& + &": { mt: "12px", pt: "12px", borderTop: 1, borderColor: "divider" },
          }}
        >
          <Link
            component={RouterLink}
            to={postPath(post.id, root)}
            sx={{
              fontSize: 12,
              fontWeight: 600,
              overflowWrap: "anywhere",
              "&::after": { content: '""', position: "absolute", inset: 0 },
            }}
          >
            {post.title}
          </Link>
          <Typography noWrap sx={{ fontSize: 11, color: "text.secondary" }}>
            {post.description}
          </Typography>
          <Typography sx={{ fontSize: 10, fontWeight: 500, color: "text.secondary" }}>
            {[post.shops[0]?.location, ...meta(post)].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export const TrendingGlobal = () => (
  <PostList
    title="Trending Global"
    params={{ sort: "trending", limit: 4 }}
    meta={(post) => [`↑ ${post.upvotes}`, plural(post._count.comments, "comment")]}
    emptyText="Nothing posted this week yet."
  />
);

export const RecentPosts = () => (
  <PostList
    title="Recent Posts"
    params={{ sort: "recent", limit: 4 }}
    meta={(post) => [timeAgo(post.createdAt)]}
    emptyText="No posts yet."
  />
);
