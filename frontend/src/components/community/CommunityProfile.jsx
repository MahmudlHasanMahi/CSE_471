import { Box, Button, ButtonBase, Divider, Link, MenuItem, Select, Skeleton, Typography } from "@mui/material";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { useCommunityStats, useInfiniteComPosts, useInfiniteMyComments } from "../../api/community.api";
import { useMyPosts } from "../../api/post.api";
import { ProfilePostCard } from "./PostCard";
import { Breadcrumbs, EmptyNote, LoadError, LoadMore, PageShell, UserAvatar } from "./parts";
import { cardSx, flattenPages, plural, postPath, softButtonSx, timeAgo, tints, useSectionRoot } from "./helpers";

const TABS = {
  purchases: {label: "Purchases", noun: "purchase", summary: "made by you"},
  posts: { label: "Posts", noun: "post", summary: "shared with your community" },
  comments: { label: "Comments", noun: "comment", summary: "written by you" },
  upvoted: { label: "Upvoted", noun: "post", summary: "you upvoted" },
  downvoted: { label: "Downvoted", noun: "post", summary: "you downvoted" },
};

const PURCHASE_SORTS = { desc: "Latest", asc: "Oldest" };
const POST_SORTS = { recent: "Newest", top: "Most upvoted" };
const COMMENT_SORTS = { newest: "Newest", oldest: "Oldest", best: "Most upvoted" };

function MyComment({ comment }) {
  const root = useSectionRoot();
  return (
    <Box component="article" sx={{ ...cardSx, position: "relative", display: "flex", flexDirection: "column", gap: "10px" }}>
      <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
        {timeAgo(comment.createdAt)} on
      </Typography>
      <Link
        component={RouterLink}
        to={postPath(comment.comPost.id, root)}
        sx={{ fontSize: 15, fontWeight: 600, overflowWrap: "anywhere", "&::after": { content: '""', position: "absolute", inset: 0 } }}
      >
        {comment.comPost.title}
      </Link>
      <Typography sx={{ fontSize: 13, lineHeight: "20px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {comment.content}
      </Typography>
      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
        {plural(comment.upvotes - comment.downvotes, "point")} ·{" "}
        {plural(comment._count.replies, "reply")}
      </Typography>
    </Box>
  );
}

// A purchase (Prisma `Post`): shop, date, items and total. Decimals may arrive as strings.
function PurchaseCard({ purchase }) {
  const amount = (value) =>
    Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const notes = purchase.notes === "None" ? "" : purchase.notes;

  return (
    <Box component="article" sx={{ ...cardSx, display: "flex", flexDirection: "column", gap: "10px" }}>
      <Box>
        <Typography sx={{ fontSize: 17, fontWeight: 600, overflowWrap: "anywhere" }}>
          {purchase.shop?.name ?? purchase.location}
        </Typography>
        <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
          {/* date has no time, so format in UTC to avoid shifting a day */}
          {new Date(purchase.date).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" })}
          {purchase.shop?.name && ` · ${purchase.location}`}
        </Typography>
      </Box>
      {purchase.items?.map((item) => (
        <Box key={item.id} sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
          <Typography sx={{ fontSize: 13, overflowWrap: "anywhere" }}>
            {item.name} ({Number(item.sizeValue)} {item.sizeUnit} × {Number(item.qty)})
          </Typography>
          <Typography sx={{ fontSize: 13 }}>{amount(item.total)}</Typography>
        </Box>
      ))}
      {notes && (
        <Typography sx={{ fontSize: 12, color: "text.secondary", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {notes}
        </Typography>
      )}
      <Divider />
      <Box sx={{ display: "flex", justifyContent: "space-between" }}>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Total</Typography>
        <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{amount(purchase.total)}</Typography>
      </Box>
    </Box>
  );
}

function ProfileCard({ stats }) {
  const total = (value, label) => (
    <Box sx={{ flex: 1 }}>
      <Typography sx={{ fontSize: 24, fontWeight: 600 }}>{value}</Typography>
      <Typography sx={{ fontSize: 11, color: "text.secondary" }}>{label}</Typography>
    </Box>
  );

  return (
    <Box component="aside" sx={{ ...cardSx, display: "flex", flexDirection: "column", gap: "16px" }}>
      <UserAvatar user={stats} size={56} bgcolor="secondary.main" />
      <Typography sx={{ fontSize: 20, fontWeight: 600, overflowWrap: "anywhere" }}>{stats.name}</Typography>
      <Divider />
      <Box>
        <Typography sx={{ fontSize: 36, fontWeight: 600, lineHeight: "54px" }}>
          {stats.points.toLocaleString("en-US")}
        </Typography>
        <Typography sx={{ fontSize: 12, fontWeight: 500, color: "text.secondary" }}>Total Points</Typography>
      </Box>
      <Divider />
      <Box sx={{ display: "flex", gap: "20px" }}>
        {total(stats.postCount, "Total posts")}
        {total(stats.commentCount, "Total comments")}
      </Box>
      {stats.memberSince && (
        <>
          <Divider />
          <Typography sx={{ fontSize: 11, color: "text.secondary" }}>
            Member since{" "}
            {new Date(stats.memberSince).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </Typography>
        </>
      )}
    </Box>
  );
}

// One component per tab (keyed by the parent), so only its query runs
function Activity({ tab, userId }) {
  const [params, setParams] = useSearchParams();
  const isComments = tab === "comments";
  const isPurchases = tab === "purchases";
  const sorts = isComments ? COMMENT_SORTS : isPurchases ? PURCHASE_SORTS : POST_SORTS;
  const requested = params.get("sort");
  const sort = Object.hasOwn(sorts, requested) ? requested : Object.keys(sorts)[0];

  const who = {
    posts: { authorId: userId },
    upvoted: { voted: "UP" },
    downvoted: { voted: "DOWN" },
  }[tab];
  const posts = useInfiniteComPosts({ limit: 10, sort, ...who }, { enabled: !isComments && !isPurchases });
  const comments = useInfiniteMyComments({ limit: 10, sort }, { enabled: isComments });
  const purchases = useMyPosts(sort, { enabled: isPurchases });
  const query = isComments ? comments : isPurchases ? purchases : posts;
  // useMyPosts returns a plain array, already filtered and sorted by the server
  const items = isPurchases ? (purchases.data ?? []) : flattenPages(query.data, isComments ? "comments" : "posts");
  const total = isPurchases ? purchases.data?.length : query.data?.pages?.[0]?.total;
  const { label, noun, summary } = TABS[tab];

  return (
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
        <Typography component="h2" sx={{ fontSize: 22, fontWeight: 600 }}>
          {label}
        </Typography>
        <Select
          size="small"
          value={sort}
          onChange={(e) =>
            setParams((current) => {
              const next = new URLSearchParams(current);
              next.set("sort", e.target.value);
              return next;
            })
          }
          inputProps={{ "aria-label": `Sort ${label.toLowerCase()}` }}
          renderValue={(value) => `Sort: ${sorts[value]}`}
          sx={{ height: 38, minWidth: 172, fontSize: 12, fontWeight: 500, bgcolor: "background.paper", "& fieldset": { borderColor: "divider" } }}
        >
          {Object.entries(sorts).map(([value, text]) => (
            <MenuItem key={value} value={value} sx={{ fontSize: 13 }}>
              {text}
            </MenuItem>
          ))}
        </Select>
      </Box>
      <Typography sx={{ fontSize: 12, color: "text.secondary" }}>
        {total === undefined ? " " : `${plural(total, noun)} ${summary}`}
      </Typography>

      {query.isError && <LoadError query={query} />}
      {query.isLoading && <Skeleton variant="rounded" height={190} />}
      {query.isSuccess && items.length === 0 && <EmptyNote>Nothing here yet.</EmptyNote>}
      {items.map((item) => {
        if (isPurchases) return <PurchaseCard key={item.id} purchase={item} />;
        if (isComments) return <MyComment key={item.id} comment={item} />;
        return <ProfilePostCard key={item.id} post={item} viewerId={userId} />;
      })}
      {!isPurchases && <LoadMore query={query} label={`Load more ${noun}s`} />}
    </Box>
  );
}

export default function CommunityProfile() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab = Object.hasOwn(TABS, requested) ? requested : "purchases";
  const stats = useCommunityStats();
  const root = useSectionRoot();
  const counts = { posts: stats.data?.postCount, comments: stats.data?.commentCount };

  return (
    <PageShell>
      <Breadcrumbs trail={["Community"]} current="Your profile" />
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 2, mt: "26px", mb: "26px" }}>
        <Typography component="h1" sx={{ fontSize: 30, fontWeight: 600 }}>
          Your community profile
        </Typography>
        <Button component={RouterLink} to={root} sx={{ ...softButtonSx, bgcolor: "background.paper" }}>
          ← Back to community
        </Button>
      </Box>

      {stats.isError && <LoadError query={stats} />}
      {stats.isLoading && <Skeleton variant="rounded" height={320} />}
      {stats.data && (
        <Box
          sx={{
            display: "grid",
            gap: "24px",
            alignItems: "start",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              md: "216px minmax(0, 1fr)",
              lg: "216px minmax(0, 1fr) 288px",
            },
          }}
        >
          <Box component="nav" aria-label="Your activity">
            <Typography sx={{ fontSize: 10, fontWeight: 600, color: "text.secondary", mb: "16px" }}>
              YOUR ACTIVITY
            </Typography>
            <Box sx={{ ...cardSx, p: "8px", display: "flex", flexDirection: "column", gap: "4px" }}>
              {Object.entries(TABS).map(([value, { label }]) => {
                const active = value === tab;
                return (
                  <ButtonBase
                    key={value}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setParams(value === "purchases" ? {} : { tab: value })}
                    sx={{
                      height: 46,
                      px: "12px",
                      borderRadius: "6px",
                      justifyContent: "space-between",
                      fontFamily: "inherit",
                      fontSize: 13,
                      fontWeight: active ? 600 : 500,
                      color: active ? "primary.main" : "text.secondary",
                      bgcolor: active ? tints.cream : "transparent",
                    }}
                  >
                    <span>{label}</span>
                    <span>{counts[value]}</span>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>

          <Activity key={tab} tab={tab} userId={stats.data.userId} />

          <Box sx={{ gridColumn: { md: "2", lg: "auto" } }}>
            <ProfileCard stats={stats.data} />
          </Box>
        </Box>
      )}
    </PageShell>
  );
}
