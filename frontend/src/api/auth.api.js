import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authApi } from "./api";
import { errorMessage } from "../utils";

// ---------- requests ---------- :)
async function loginRequest({ email, password }) {
  try {
    const { data } = await authApi.post("/login", { email, password });
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, "Login failed. Please try again."), {
      cause: err,
    });
  }
}

async function registerRequest({ name, email, password }) {
  try {
    const { data } = await authApi.post("/register", { name, email, password });
    return data;
  } catch (err) {
    throw new Error(
      errorMessage(err, "Registration failed. Please try again."),
      { cause: err },
    );
  }
}

async function logoutRequest() {
  await authApi.post("/logout");
}

// ---------- hooks ---------- :)
export function useLogin() {
  return useMutation({ mutationFn: loginRequest });
}

export function useRegister() {
  return useMutation({ mutationFn: registerRequest });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logoutRequest,
    onSettled: () => {
      queryClient.clear();
      window.location.href = "/login/";
    },
  });
}
