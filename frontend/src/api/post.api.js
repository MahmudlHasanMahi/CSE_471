import { useMutation } from "@tanstack/react-query";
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

// ---------- hooks ----------
export function useScanReceipt() {
  return useMutation({ mutationFn: scanReceiptRequest });
}

export function useCreatePost() {
  return useMutation({ mutationFn: createPostRequest });
}
