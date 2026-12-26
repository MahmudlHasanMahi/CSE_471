import { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, InputBase, Skeleton, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { useSearchParams } from "react-router-dom";
import { useCommunityStats, useCreateComPost, useInfiniteComPosts } from "../../api/community.api";
import FeedFilters from "./FeedFilters";
import PostForm from "./PostForm";
import { PostCard } from "./PostCard";
import { PointsCard, RecentPosts, TrendingGlobal } from "./Sidebar";
import { Breadcrumbs, EmptyNote, LoadError, LoadMore, PageShell } from "./parts";
import { cardSx, flattenPages, plural, tints } from "./helpers";

const PAGE_SIZE = 10;
const SORTS = { trending: "Trending", recent: "Recent" };

function Composer() {
  const create = useCreateComPost();

  return (
    <Box sx={{ ...cardSx, display: "flex", flexDirection: "column", gap: "14px" }}>
      <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600 }}>
        Start a conversation
      </Typography>
      <PostForm mutation={create} submitLabel="Make New Post" onSubmit={(payload) => create.mutateAsync(payload)} />
    </Box>
  );
}

// Types into local state, writes to the URL once typing pauses
function DiscussionSearch({ initial, onSearch }) {
  const [text, setText] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const timer = useRef(null);

  // follow the URL when something else changes it (the Community tab, Back)
  if (initial !== seen) {
    setSeen(initial);
    if (text.trim() !== initial) setText(initial);
  }

  // a search still pending must not pull the user back after they leave
  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (value) => {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearch(value.trim()), 300);
  };

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: "10px",
        height: 46,
        px: "14px",
        border: 1,
        borderColor: "divider",
        borderRadius: "8px",
        "&:focus-within": { borderColor: "primary.main" },
      }}
    >
      <SearchIcon sx={{ fontSize: 19, color: "text.secondary" }} />
      <InputBase
        fullWidth
        value={text}
        onChange={(e) => change(e.target.value)}
        placeholder="Search discussions..."
        slotProps={{ input: { "aria-label": "Search discussions", maxLength: 100 } }}
        sx={{ fontSize: 13 }}
      />
    </Box>
  );
}

export default function CommunityFeed() {
  // Sort, search and filters live in the URL, so they survive reload and Back
  const [params, setParams] = useSearchParams();
  const sort = params.get("sort") === "recent" ? "recent" : "trending";
  const q = params.get("q") ?? "";
  const linked = (kind) =>
    params.get(`${kind}Id`)
      ? { id: params.get(`${kind}Id`), name: params.get(`${kind}Name`) ?? "" }
      : null;
  const product = linked("product");
  const shop = linked("shop");

  const update = (changes, options) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      return next;
    }, options);

  const viewerId = useCommunityStats().data?.userId;
  const feed = useInfiniteComPosts({
    limit: PAGE_SIZE,
    sort,
    q: q || undefined,
    productId: product?.id,
    shopId: shop?.id,
  });
  const posts = flattenPages(feed.data, "posts");
  const total = feed.data?.pages[0]?.total;
  const filtered = Boolean(q || product || shop);

  return (
    <PageShell>
      <Breadcrumbs current="Community" />
      <Typography component="h1" sx={{ fontSize: 32, fontWeight: 600, lineHeight: "48px", mt: "10px" }}>
        Community Discussions
      </Typography>
      <Typography sx={{ fontSize: 14, color: "text.secondary", mt: "10px", mb: "28px" }}>
        Share a price find, ask a question, or hear from the people who shop where you do.
      </Typography>

      <Box
        sx={{
          display: "grid",
          gap: "24px",
          alignItems: "start",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "minmax(0, 1fr) 288px",
            lg: "216px minmax(0, 1fr) 288px",
          },
        }}
      >
        <Box sx={{ gridColumn: { md: "1 / -1", lg: "auto" } }}>
          <FeedFilters
            key={`${product?.id}-${shop?.id}`}
            product={product}
            shop={shop}
            onApply={(p, s) =>
              update({
                productId: p?.id,
                productName: p?.name,
                shopId: s?.id,
                shopName: s?.name,
              })
            }
          />
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <Composer />

          <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 1 }}>
            <Box>
              <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                Discussions
              </Typography>
              <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
                {total === undefined ? " " : plural(total, "conversation")}
                {q ? " · most relevant first" : sort === "trending" ? " · most upvoted this week" : ""}
              </Typography>
            </Box>
            <Box role="group" aria-label="Sort discussions" sx={{ display: "flex", gap: "4px", p: "4px", bgcolor: tints.toggle, borderRadius: "7px" }}>
              {Object.entries(SORTS).map(([value, label]) => {
                const active = !q && sort === value;
                return (
                  <ButtonBase
                    key={value}
                    aria-pressed={active}
                    disabled={Boolean(q)}
                    onClick={() => update({ sort: value === "recent" ? value : "" })}
                    sx={{
                      px: "14px",
                      py: "8px",
                      borderRadius: "5px",
                      fontFamily: "inherit",
                      fontSize: 12,
                      fontWeight: active ? 600 : 500,
                      color: active ? "primary.main" : "text.secondary",
                      bgcolor: active ? "background.paper" : "transparent",
                    }}
                  >
                    {label}
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>

          <DiscussionSearch initial={q} onSearch={(value) => update({ q: value }, { replace: true })} />

          {feed.isError && <LoadError query={feed} />}
          {feed.isLoading &&
            [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={170} />)}

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: "16px",
              opacity: feed.isPlaceholderData ? 0.6 : 1,
            }}
          >
            {posts.map((post) => (
              <PostCard key={post.id} post={post} viewerId={viewerId} />
            ))}
          </Box>

          {feed.isSuccess && posts.length === 0 && (
            <EmptyNote>
              {filtered
                ? "No discussions match your search or filters."
                : sort === "trending"
                  ? "Nothing posted this week yet. Switch to Recent to see older discussions."
                  : "No discussions yet. Start the first one."}
            </EmptyNote>
          )}
          <LoadMore query={feed} label="Load more discussions" />
        </Box>

        <Box component="aside" sx={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <PointsCard />
          <TrendingGlobal />
          <RecentPosts />
        </Box>
      </Box>
    </PageShell>
  );
}
