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

export function useCreateShop() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createShopRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["shops"] });
    },
  });
}
