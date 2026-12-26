import { useQuery } from "@tanstack/react-query";
import coreApi from "./api";
import { errorMessage } from "../utils";

async function fetchUnitPrices(productId, signal) {
  try {
    const { data } = await coreApi.get("/unit-prices", {
      params: { productId },
      signal,
    });
    const items = Array.isArray(data) ? data : data?.items;
    if (Array.isArray(items)) return items;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load unit prices."), { cause: err });
  }
  throw new Error("The unit-price service returned an unreadable comparison.");
}

export function useUnitPrices(productId) {
  return useQuery({
    queryKey: ["unit-prices", productId],
    queryFn: ({ signal }) => fetchUnitPrices(productId, signal),
    enabled: Boolean(productId),
  });
}
