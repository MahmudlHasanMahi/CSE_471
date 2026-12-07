import { useMutation } from "@tanstack/react-query";
import { coreApi } from "./api";

function errorMessage(err, fallback) {
  const msg = err.response?.data?.message;
  return Array.isArray(msg) ? msg[0] : msg || fallback;
}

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

// ---------- hooks ----------
export function useScanReceipt() {
  return useMutation({ mutationFn: scanReceiptRequest });
}
