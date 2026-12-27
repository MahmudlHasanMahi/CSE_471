import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import coreApi from "./api";
import { errorMessage } from "../utils";

// ---------- requests ----------
async function fetchShopsRequest() {
  try {
    const { data } = await coreApi.get("/shops");
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load shops."), {
      cause: err,
    });
  }
}

async function fetchMyShopsRequest() {
  try {
    const { data } = await coreApi.get("/shops/mine");
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load your stores."), {
      cause: err,
    });
  }
}

async function fetchSellerShopProductsRequest(shopId) {
  try {
    const { data } = await coreApi.get(
      `/shops/${encodeURIComponent(shopId)}/products/manage`,
    );
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load shop products."), {
      cause: err,
    });
  }
}

async function searchShopsByNameRequest(name) {
  try {
    const { data } = await coreApi.get("/shops/search", {
      params: { name },
    });
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not search shops."), {
      cause: err,
    });
  }
}

async function fetchShopProductsRequest(shopId, productId) {
  try {
    const { data } = await coreApi.get(`/shops/${shopId}/products`, {
      // axios leaves out params that are undefined or null
      params: { product_id: productId || undefined },
    });
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load the shop's products."), {
      cause: err,
    });
  }
}

async function fetchNearbyShopsRequest({ lat, lng, km, productId }) {
  try {
    const { data } = await coreApi.get("/shops/nearby", {
      params: { lat, lng, km, product_id: productId },
    });
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load nearby shops."), {
      cause: err,
    });
  }
}

async function createShopRequest(payload) {
  try {
    const { data } = await coreApi.post("/shops", payload);
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not create the shop."), {
      cause: err,
    });
  }
}

async function createShopProductRequest(shopId, payload) {
  try {
    const { data } = await coreApi.post(
      `/shops/${encodeURIComponent(shopId)}/products`,
      payload,
    );
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not add the product."), {
      cause: err,
    });
  }
}

async function updateShopProductRequest(shopId, listingId, payload) {
  try {
    const { data } = await coreApi.patch(
      `/shops/${encodeURIComponent(shopId)}/products/${encodeURIComponent(listingId)}`,
      payload,
    );
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not update the product."), {
      cause: err,
    });
  }
}

// ---------- hooks ----------
export function useGetShops(options = {}) {
  return useQuery({
    queryKey: ["shops"],
    queryFn: fetchShopsRequest,
    ...options,
  });
}

export function useGetMyShops(options = {}) {
  return useQuery({
    queryKey: ["shops", "mine"],
    queryFn: fetchMyShopsRequest,
    ...options,
  });
}

export function useGetShopProducts(shopId, options = {}) {
  return useQuery({
    queryKey: ["shops", shopId, "products", "manage"],
    queryFn: () => fetchSellerShopProductsRequest(shopId),
    enabled: Boolean(shopId),
    ...options,
  });
}

export function useSearchShops(name, options = {}) {
  return useQuery({
    queryKey: ["shops", "search", name],
    queryFn: () => searchShopsByNameRequest(name),
    enabled: !!name?.trim(),
    ...options,
  });
}

// Leave out productId to get every product in the shop
export function useShopProducts(shopId, productId, options = {}) {
  return useQuery({
    queryKey: ["shops", shopId, "products", productId ?? null],
    queryFn: () => fetchShopProductsRequest(shopId, productId),
    ...options,
    enabled: Boolean(shopId) && (options.enabled ?? true),
  });
}

// Waits until the user's location and distance are all known
export function useNearbyShops({ lat, lng, km, productId } = {}, options = {}) {
  return useQuery({
    queryKey: ["shops", "nearby", lat, lng, km, productId ?? null],
    queryFn: () => fetchNearbyShopsRequest({ lat, lng, km, productId }),
    ...options,
    enabled: lat != null && lng != null && km > 0 && (options.enabled ?? true),
  });
}

export function useCreateShop() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createShopRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shops"] });
    },
  });
}

export function useCreateShopProduct(shopId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => createShopProductRequest(shopId, payload),
    onSuccess: (created) => {
      queryClient.setQueryData(
        ["shops", shopId, "products", "manage"],
        (current) => {
          if (!Array.isArray(current)) return current;
          if (current.some((item) => item.id === created.id)) return current;
          return [...current, created];
        },
      );
      queryClient.invalidateQueries({
        queryKey: ["shops", shopId, "products"],
      });
      queryClient.invalidateQueries({ queryKey: ["product-categories"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useUpdateShopProduct(shopId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...payload }) =>
      updateShopProductRequest(shopId, id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(
        ["shops", shopId, "products", "manage"],
        (current) => {
          if (!Array.isArray(current)) return current;
          return current.map((item) =>
            item.id === updated.id ? updated : item,
          );
        },
      );
      queryClient.invalidateQueries({
        queryKey: ["shops", shopId, "products"],
      });
    },
  });
}
