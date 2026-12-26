import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import coreApi from "./api";

const catalogPath = "/admin/catalog";
const catalogKey = ["admin-catalog"];
const fuzzyConflictCodes = new Set([
  "SHOP_DUPLICATE_CANDIDATES",
  "PRODUCT_DUPLICATE_CANDIDATES",
]);

async function catalogRequest(method, path, data, params) {
  try {
    const response = await coreApi({ method, url: `${catalogPath}/${path}`, data, params });
    return response.data;
  } catch (cause) {
    const { status, data: body } = cause.response ?? {};
    const message = Array.isArray(body?.message)
      ? body.message.filter((part) => typeof part === "string").join(" ")
      : body?.message;
    const error = new Error(
      (typeof message === "string" && message) || "The catalog request failed. Please try again.",
      { cause },
    );
    // Only an explicit fuzzy conflict earns a retry. A hard conflict may also
    // return matches, but the UI must never offer an override for it.
    if (status === 409 && body?.canOverride === true && fuzzyConflictCodes.has(body.code) && Array.isArray(body.candidates)) {
      error.duplicateCandidates = body.candidates.filter((candidate) => candidate?.id);
    }
    throw error;
  }
}

function useCatalogList(resource, { includeInactive = false, shopId, productId, ...options } = {}) {
  const params = { includeInactive, shopId, productId };
  return useQuery({
    ...options,
    queryKey: [...catalogKey, resource, params],
    queryFn: async () => {
      const result = await catalogRequest("get", resource, undefined, params);
      const items = Array.isArray(result) ? result : result?.items;
      if (!Array.isArray(items)) throw new Error("The catalog returned an invalid list.");
      return items;
    },
  });
}

function useCatalogMutation(mutationFn, publicKeys = []) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all(
      [catalogKey, ...publicKeys].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    ),
  });
}

const shopKeys = [["shops"]];
const productKeys = [["products"], ["product-list"], ["product-categories"]];

export function useAdminShops(options) {
  return useCatalogList("shops", options);
}

export function useAdminProducts(options) {
  return useCatalogList("products", options);
}

export function useAdminShopProducts(options) {
  return useCatalogList("associations", options);
}

export function useCreateAdminShop() {
  return useCatalogMutation((payload) => catalogRequest("post", "shops", payload), shopKeys);
}

export function useUpdateAdminShop() {
  return useCatalogMutation(
    ({ id, ...payload }) => catalogRequest("patch", `shops/${id}`, payload),
    shopKeys,
  );
}

export function useDeactivateAdminShop() {
  return useCatalogMutation((id) => catalogRequest("delete", `shops/${id}`), shopKeys);
}

export function useReactivateAdminShop() {
  return useCatalogMutation(
    (id) => catalogRequest("patch", `shops/${id}`, { isActive: true }),
    shopKeys,
  );
}

export function useCreateAdminProduct() {
  return useCatalogMutation(
    (payload) => catalogRequest("post", "products", payload),
    productKeys,
  );
}

export function useUpdateAdminProduct() {
  return useCatalogMutation(
    ({ id, ...payload }) => catalogRequest("patch", `products/${id}`, payload),
    productKeys,
  );
}

export function useDeactivateAdminProduct() {
  return useCatalogMutation(
    (id) => catalogRequest("delete", `products/${id}`),
    productKeys,
  );
}

export function useReactivateAdminProduct() {
  return useCatalogMutation(
    (id) => catalogRequest("patch", `products/${id}`, { isActive: true }),
    productKeys,
  );
}

export function useCreateAdminShopProduct() {
  return useCatalogMutation((payload) => catalogRequest("post", "associations", payload));
}

export function useDeactivateAdminShopProduct() {
  return useCatalogMutation((id) => catalogRequest("delete", `associations/${id}`));
}
