import coreApi from "./api";
import { errorMessage } from "../utils";
import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query";

async function request(fn, fallbackMessage) {
  try {
    const { data } = await fn();
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, fallbackMessage), { cause: err });
  }
}

export const communityKeys = {
  all: ["com-posts"],
  lists: () => ["com-posts", "list"],
  list: (params) => ["com-posts", "list", params ?? {}],
  details: () => ["com-posts", "detail"],
  detail: (postId) => ["com-posts", "detail", postId],
  commentsAll: () => ["com-post-comments"],
  postComments: (postId) => ["com-post-comments", postId],
  commentList: (postId, params) => ["com-post-comments", postId, params ?? {}],
  // "Load more" lists sit under the same prefixes, so invalidation covers them
  infiniteList: (params) => ["com-posts", "list", "infinite", params ?? {}],
  infiniteComments: (postId, params) => [
    "com-post-comments",
    postId,
    "infinite",
    params ?? {},
  ],
  myComments: () => ["com-post-comments", "mine"],
  stats: () => ["com-stats"],
};

// Applies `change` to every item of a cached list, whether it is a single page
// ({ posts: [...] }) or a "load more" query ({ pages: [...] }).
function mapCached(old, field, change) {
  if (old?.pages) {
    return { ...old, pages: old.pages.map((p) => mapCached(p, field, change)) };
  }
  if (!old?.[field]) return old;
  return { ...old, [field]: old[field].map(change) };
}

function nextOffset({ offset, limit, total }) {
  return offset + limit < total ? offset + limit : undefined;
}

// ============================================================================
// Raw API functions
// ============================================================================

// GET /com-posts?limit=&offset=&productId=&shopId=&tag=&q=&sort=&authorId=&voted=
export function listComPosts(params) {
  return request(
    () => coreApi.get("/com-posts", { params }),
    "Unable to load community posts.",
  );
}

// GET /com-posts/:postId
export function getComPost(postId) {
  return request(
    () => coreApi.get(`/com-posts/${postId}`),
    "Unable to load community post.",
  );
}

// POST /com-posts  { title, description, tags?, productIds?, shopIds? }
export function createComPost(payload) {
  return request(
    () => coreApi.post("/com-posts", payload),
    "Unable to create community post.",
  );
}

// PATCH /com-posts/:postId  { title?, description?, tags?, productIds?, shopIds? }
export function updateComPost({ postId, ...payload }) {
  return request(
    () => coreApi.patch(`/com-posts/${postId}`, payload),
    "Unable to update community post.",
  );
}

// DELETE /com-posts/:postId
export function deleteComPost(postId) {
  return request(
    () => coreApi.delete(`/com-posts/${postId}`),
    "Unable to delete community post.",
  );
}

// POST /com-posts/:postId/vote  { type: "UP" | "DOWN" }
export function voteComPost({ postId, type }) {
  return request(
    () => coreApi.post(`/com-posts/${postId}/vote`, { type }),
    "Unable to submit vote.",
  );
}

// GET /com-posts/:postId/comments?limit=&offset=&parentId=&sort=
export function listComments(postId, params) {
  return request(
    () => coreApi.get(`/com-posts/${postId}/comments`, { params }),
    "Unable to load comments.",
  );
}

// POST /com-posts/:postId/comments  { content, parentId?, productIds?, shopIds? }
export function createComment({ postId, ...payload }) {
  return request(
    () => coreApi.post(`/com-posts/${postId}/comments`, payload),
    "Unable to post comment.",
  );
}

// PATCH /com-posts/comments/:commentId  { content?, productIds?, shopIds? }
export function updateComment({ commentId, ...payload }) {
  return request(
    () => coreApi.patch(`/com-posts/comments/${commentId}`, payload),
    "Unable to update comment.",
  );
}

// DELETE /com-posts/comments/:commentId
export function deleteComment(commentId) {
  return request(
    () => coreApi.delete(`/com-posts/comments/${commentId}`),
    "Unable to delete comment.",
  );
}

// POST /com-posts/comments/:commentId/vote  { type: "UP" | "DOWN" }
export function voteComment({ commentId, type }) {
  return request(
    () => coreApi.post(`/com-posts/comments/${commentId}/vote`, { type }),
    "Unable to submit vote.",
  );
}

// GET /com-posts/me/stats
export function getMyStats() {
  return request(
    () => coreApi.get("/com-posts/me/stats"),
    "Unable to load your community profile.",
  );
}

// GET /com-posts/me/comments?limit=&offset=&sort=
export function listMyComments(params) {
  return request(
    () => coreApi.get("/com-posts/me/comments", { params }),
    "Unable to load your comments.",
  );
}

// ============================================================================
// Community Post Hooks
// ============================================================================

// Feed listing: { posts, total, limit, offset }
export function useComPosts(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: communityKeys.list(params),
    queryFn: () => listComPosts(params),
    enabled,
    placeholderData: keepPreviousData,
  });
}

// Feed with "load more": data.pages[] of { posts, total, limit, offset }
export function useInfiniteComPosts(params, { enabled = true } = {}) {
  return useInfiniteQuery({
    queryKey: communityKeys.infiniteList(params),
    queryFn: ({ pageParam }) => listComPosts({ ...params, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: nextOffset,
    enabled,
    placeholderData: keepPreviousData,
  });
}

// The signed-in user: { userId, name, avatarUrl, memberSince, points,
// postCount, commentCount }
export function useCommunityStats() {
  return useQuery({
    queryKey: communityKeys.stats(),
    queryFn: getMyStats,
  });
}

// Single post detail with tagged products, shops, comment count, and userVote
export function useComPost(postId, { enabled = true } = {}) {
  return useQuery({
    queryKey: communityKeys.detail(postId),
    queryFn: () => getComPost(postId),
    enabled: Boolean(postId) && enabled,
  });
}

export function useCreateComPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createComPost,
    onSuccess: (created) => {
      queryClient.setQueryData(communityKeys.detail(created.id), created);
      queryClient.invalidateQueries({ queryKey: communityKeys.lists() });
      queryClient.invalidateQueries({ queryKey: communityKeys.stats() });
    },
  });
}

export function useUpdateComPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateComPost,
    onSuccess: (updated) => {
      queryClient.setQueryData(communityKeys.detail(updated.id), updated);
      queryClient.setQueriesData(
        { queryKey: communityKeys.lists() },
        (old) =>
          mapCached(old, "posts", (p) => (p.id === updated.id ? updated : p)),
      );
    },
  });
}

export function useDeleteComPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteComPost,
    onSuccess: (_, postId) => {
      queryClient.removeQueries({ queryKey: communityKeys.detail(postId) });
      queryClient.removeQueries({
        queryKey: communityKeys.postComments(postId),
      });
      queryClient.invalidateQueries({ queryKey: communityKeys.lists() });
      queryClient.invalidateQueries({ queryKey: communityKeys.myComments() });
      queryClient.invalidateQueries({ queryKey: communityKeys.stats() });
    },
  });
}

export function useVoteComPost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: voteComPost,
    onSuccess: (result) => {
      const patch = {
        upvotes: result.upvotes,
        downvotes: result.downvotes,
        userVote: result.userVote,
      };

      queryClient.setQueryData(communityKeys.detail(result.id), (old) =>
        old ? { ...old, ...patch } : old,
      );

      queryClient.setQueriesData(
        { queryKey: communityKeys.lists() },
        (old) =>
          mapCached(old, "posts", (p) =>
            p.id === result.id ? { ...p, ...patch } : p,
          ),
      );
      // voting on your own post changes your points
      queryClient.invalidateQueries({ queryKey: communityKeys.stats() });
    },
  });
}

// ============================================================================
// Comment Hooks
// ============================================================================

// Top-level comments (omit parentId) or replies (pass parentId)
// Returns: { comments, total, limit, offset }
export function useComments(postId, params, { enabled = true } = {}) {
  return useQuery({
    queryKey: communityKeys.commentList(postId, params),
    queryFn: () => listComments(postId, params),
    enabled: Boolean(postId) && enabled,
    placeholderData: keepPreviousData,
  });
}

// Same as useComments, with "load more": data.pages[] of { comments, total, ... }
export function useInfiniteComments(postId, params) {
  return useInfiniteQuery({
    queryKey: communityKeys.infiniteComments(postId, params),
    queryFn: ({ pageParam }) =>
      listComments(postId, { ...params, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: nextOffset,
    enabled: Boolean(postId),
    placeholderData: (previous, previousQuery) =>
      // keep the old list while re-sorting, but never show another post's
      previousQuery?.queryKey[1] === postId ? previous : undefined,
  });
}

export function useInfiniteMyComments(params, { enabled = true } = {}) {
  return useInfiniteQuery({
    queryKey: [...communityKeys.myComments(), params ?? {}],
    queryFn: ({ pageParam }) =>
      listMyComments({ ...params, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: nextOffset,
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useCreateComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createComment,
    onSuccess: (_, { postId }) => {
      queryClient.invalidateQueries({
        queryKey: communityKeys.postComments(postId),
      });
      queryClient.invalidateQueries({
        queryKey: communityKeys.detail(postId),
      });
      queryClient.invalidateQueries({ queryKey: communityKeys.lists() });
      queryClient.invalidateQueries({ queryKey: communityKeys.myComments() });
      queryClient.invalidateQueries({ queryKey: communityKeys.stats() });
    },
  });
}

export function useUpdateComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateComment,
    onSuccess: (updated) => {
      // merge, so fields only some lists carry (such as comPost) survive
      queryClient.setQueriesData(
        { queryKey: communityKeys.commentsAll() },
        (old) =>
          mapCached(old, "comments", (c) =>
            c.id === updated.id ? { ...c, ...updated } : c,
          ),
      );
    },
  });
}

export function useDeleteComment() {
  const queryClient = useQueryClient();

  return useMutation({
    // Accepts either a string commentId or { commentId, postId } for scoped invalidation
    mutationFn: (arg) =>
      deleteComment(typeof arg === "string" ? arg : arg.commentId),
    onSuccess: (_, arg) => {
      const postId = typeof arg === "string" ? undefined : arg?.postId;

      queryClient.invalidateQueries({
        queryKey: postId
          ? communityKeys.postComments(postId)
          : communityKeys.commentsAll(),
      });
      if (postId) {
        queryClient.invalidateQueries({
          queryKey: communityKeys.detail(postId),
        });
      }
      queryClient.invalidateQueries({ queryKey: communityKeys.lists() });
      queryClient.invalidateQueries({ queryKey: communityKeys.myComments() });
      queryClient.invalidateQueries({ queryKey: communityKeys.stats() });
    },
  });
}

export function useVoteComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: voteComment,
    onSuccess: (result) => {
      const patch = {
        upvotes: result.upvotes,
        downvotes: result.downvotes,
        userVote: result.userVote,
      };

      queryClient.setQueriesData(
        { queryKey: communityKeys.commentsAll() },
        (old) =>
          mapCached(old, "comments", (c) =>
            c.id === result.id ? { ...c, ...patch } : c,
          ),
      );
      queryClient.invalidateQueries({ queryKey: communityKeys.stats() });
    },
  });
}
