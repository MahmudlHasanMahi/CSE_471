import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { coreApi } from "./api";
import { errorMessage } from "../utils";


// ---------- requests ----------
async function scanReceiptRequest(file) {
  const formData = new FormData();
  formData.append("receipt", file);

  try {
    const { data } = await coreApi.post("posts/scan-receipt", formData, {
      timeout: 60000, // the AI call can retry, so give it time
    });
    return data;
  } catch (err) {
    throw new Error(
      errorMessage(err, "Could not read the receipt. Please try again."),
      { cause: err },
    );
  }
}

async function createPostRequest(payload) {
  try {
    const { data } = await coreApi.post("/posts", payload);
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not submit the post."), {
      cause: err,
    });
  }
}

async function getMyPostsRequest(order) {
  try {
    const { data } = await coreApi.get("/posts/mine", { params: { order } });
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load your purchases."), {
      cause: err,
    });
  }
}

// ---------- hooks ----------
export function useScanReceipt() {
  return useMutation({ mutationFn: scanReceiptRequest });
}

export function useCreatePost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPostRequest,
    // Refresh My Purchases / profile purchase lists after a new post is made.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["posts"] }),
  });
}

// order: "desc" (latest first) or "asc" (oldest first)
export function useMyPosts(order = "desc", options = {}) {
  return useQuery({
    queryKey: ["posts", "mine", order],
    queryFn: () => getMyPostsRequest(order),
    ...options,
  });
}
