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

async function getFromCore(url, params, fallbackMessage) {
  try {
    const { data } = await coreApi.get(url, { params });
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, fallbackMessage), { cause: err });
  }
}

// Catalogue listing: { items, page, limit, total, totalPages }
export function useProductList(params, { enabled = true } = {}) {
  return useQuery({
    queryKey: ["product-list", params],
    queryFn: () => getFromCore("/products", params, "Unable to load products."),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useProduct(id) {
  return useQuery({
    queryKey: ["product", id],
    queryFn: () => getFromCore(`/products/${id}`, undefined, "Unable to load the product."),
    enabled: Boolean(id),
  });
}

export function useProductShops(id) {
  return useQuery({
    queryKey: ["product-shops", id],
    queryFn: () =>
      getFromCore(
        `/products/${encodeURIComponent(id)}/shops`,
        undefined,
        "Unable to load shops for this product.",
      ),
    enabled: Boolean(id),
  });
}

// { minPrice, maxPrice } from the 10 latest purchases across all shops
export function useProductPriceRange(id) {
  return useQuery({
    queryKey: ["product-price-range", id],
    queryFn: () =>
      getFromCore(
        `/products/${id}/price-range`,
        undefined,
        "Unable to load the price range.",
      ),
    enabled: Boolean(id),
  });
}

// Purchase-post price history for one product.
// { product, period: { key, days, bucketDays, from, to }, records: [...] }
export function useProductPriceHistory(id, period = "90D") {
  return useQuery({
    queryKey: ["product-price-history", id, period],
    queryFn: () =>
      getFromCore(
        `/products/${encodeURIComponent(id)}/price-history`,
        { period },
        "Unable to load price history.",
      ),
    enabled: Boolean(id),
  });
}

// Sidebar categories: { items: [{ id, name, count }], total }
export function useCategories() {
  return useQuery({
    queryKey: ["product-categories"],
    queryFn: () =>
      getFromCore("/products/categories", undefined, "Unable to load categories."),
    staleTime: 5 * 60 * 1000,
  });
}
