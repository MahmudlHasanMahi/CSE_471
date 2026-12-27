import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import coreApi from "./api";
import { errorMessage } from "../utils";

function filterParams({ productId = "", shopId = "" } = {}) {
  return Object.fromEntries(
    Object.entries({ productId, shopId }).filter(([, value]) => value),
  );
}

async function request(method, url, { data, params } = {}) {
  try {
    const response = await coreApi({ method, url, data, params });
    return response.data;
  } catch (cause) {
    throw new Error(errorMessage(cause, "Could not load product availability."), { cause });
  }
}

export function useAvailability({ productId = "", shopId = "" } = {}) {
  return useQuery({
    queryKey: ["availability", { productId, shopId }],
    enabled: Boolean(productId || shopId),
    queryFn: () => request("get", "/availability", { params: filterParams({ productId, shopId }) }),
  });
}

export function useManageAvailability({ productId = "", shopId = "" } = {}) {
  return useQuery({
    queryKey: ["availability-manage", { productId, shopId }],
    queryFn: () => request("get", "/availability/manage", { params: filterParams({ productId, shopId }) }),
  });
}

export function useUpdateAvailability() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...payload }) => request("patch", `/availability/manage/${id}`, { data: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["availability"] });
      queryClient.invalidateQueries({ queryKey: ["availability-manage"] });
    },
  });
}
