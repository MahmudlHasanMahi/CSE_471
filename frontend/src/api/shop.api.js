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

// ---------- hooks ----------
export function useGetShops(options = {}) {
  return useQuery({
    queryKey: ["shops"],
    queryFn: fetchShopsRequest,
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
