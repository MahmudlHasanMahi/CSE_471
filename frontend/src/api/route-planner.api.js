import { useMutation } from "@tanstack/react-query";
import coreApi from "./api";
import { errorMessage } from "../utils";

async function planRoute(payload) {
  try {
    const { data } = await coreApi.post("/routes/plan", payload);
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not plan the route."), { cause: err });
  }
}

export function usePlanRoute() {
  return useMutation({ mutationFn: planRoute });
}
