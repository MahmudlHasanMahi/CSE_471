import coreApi from "./api";
import { errorMessage } from "../utils";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

// API Functions for calling the backend

// Unwraps axios responses and turns backend errors into plain Error messages
async function request(fn, fallbackMessage) {
  try {
    const { data } = await fn();
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, fallbackMessage), { cause: err });
  }
}

async function fetchWatches() {
  return request(
    () => coreApi.get("/watches"),
    "Unable to fetch watch list.",
  );
}

async function fetchWatch(productId) {
  const data = await request(
    () => coreApi.get(`/watches/${productId}`),
    "Unable to fetch watch.",
  );
  // NestJS sends an empty body ("") when returning null, so normalize it to null
  return data || null;
}

// PUT matches WatchController's upsert: creates a watch or replaces the existing one
async function saveWatch({ productId, price, latitude, longitude, distanceKm }) {
  return request(
    () =>
      coreApi.put(`/watches/${productId}`, {
        price,
        latitude,
        longitude,
        distanceKm,
      }),
    "Unable to save watch.",
  );
}

// PATCH sends only the fields passed alongside productId (partial update)
async function updateWatch({ productId, ...fields }) {
  return request(
    () => coreApi.patch(`/watches/${productId}`, fields),
    "Unable to update watch.",
  );
}

async function deleteWatch(productId) {
  return request(
    () => coreApi.delete(`/watches/${productId}`),
    "Unable to remove watch.",
  );
}

// Hooks (call these from frontend)

export function useListWatches() {
  return useQuery({
    queryKey: ["watches"], // refetched whenever the ["watches"] key is invalidated
    queryFn: fetchWatches,
  });
}

export function useWatch(productId) {
  return useQuery({
    // Nested under ["watches"] so invalidating ["watches"] also refreshes this query
    queryKey: ["watches", productId],
    queryFn: () => fetchWatch(productId),
    // Prevents calling GET /watches/undefined before a productId is available
    enabled: Boolean(productId),
  });
}

// Shared by all watch mutations: run the request, then refresh watch queries
function useWatchMutation(mutationFn) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      // Prefix-matches both ["watches"] and ["watches", productId]
      queryClient.invalidateQueries({ queryKey: ["watches"] });
    },
  });
}

export function useSaveWatch() {
  return useWatchMutation(saveWatch);
}

export function useUpdateWatch() {
  return useWatchMutation(updateWatch);
}

export function useRemoveWatch() {
  return useWatchMutation(deleteWatch);
}
