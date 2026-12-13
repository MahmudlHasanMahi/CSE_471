import coreApi from "./api";
import { errorMessage } from "../utils";
import { useQuery, keepPreviousData } from "@tanstack/react-query";

async function fetchProducts(query) {
  try {
    const { data } = await coreApi.post("/products/search-by-tag", {
      query,
    });

    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Unable to query products."), {
      cause: err,
    });
  }
}

export function useGetProducts(query) {
  return useQuery({
    queryKey: ["products", query],
    queryFn: () => fetchProducts(query),
    enabled: !!query?.trim(),
    placeholderData: keepPreviousData, // no flicker between keystrokes
  });
}
