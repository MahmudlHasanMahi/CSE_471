import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { coreApi } from "./api";

function errorMessage(err, fallback) {
  const msg = err.response?.data?.message;
  return Array.isArray(msg) ? msg[0] : msg || fallback;
}

// ---------- requests ----------
async function fetchProfileRequest() {
  try {
    const { data } = await coreApi.get("/profiles/me");
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Could not load your profile."), {
      cause: err,
    });
  }
}

// async function updateProfileRequest({ name }) {
//   try {
//     const { data } = await coreApi.post("/profiles", { name });
//     return data;
//   } catch (err) {
//     throw new Error(errorMessage(err, "Could not update your profile."), {
//       cause: err,
//     });
//   }
// }

// ---------- hooks ----------
export function useProfile(options = {}) {
  return useQuery({
    queryKey: ["profile"],
    queryFn: fetchProfileRequest,
    ...options,
  });
}

// export function useUpdateProfile() {
//   const queryClient = useQueryClient();
//   return useMutation({
//     mutationFn: updateProfileRequest,
//     onSuccess: (profile) => {
//       queryClient.setQueryData(["profile"], profile);
//       queryClient.setQueryData(["session"], profile);
//     },
//   });
// }
