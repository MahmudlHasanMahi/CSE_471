import axios from "axios";

const CORE_ORIGIN = (import.meta.env.VITE_CORE_API_URL || "").replace(
  /\/$/,
  "",
);
const AUTH_ORIGIN = (import.meta.env.VITE_AUTH_API_URL || "").replace(
  /\/$/,
  "",
);
const CORE_BASE_URL = CORE_ORIGIN ? `${CORE_ORIGIN}/api` : "/api";
const AUTH_BASE_URL = AUTH_ORIGIN
  ? `${AUTH_ORIGIN}/auth`
  : `${CORE_BASE_URL}/auth`;

export const authApi = axios.create({
  baseURL: AUTH_BASE_URL,
  withCredentials: true,
});

export const coreApi = axios.create({
  baseURL: CORE_BASE_URL,
  withCredentials: true,
});

let refreshing = null;

function redirectToLogin() {
  if (
    typeof window !== "undefined" &&
    !window.location.pathname.startsWith("/login")
  ) {
    window.location.href = "/login/";
  }
}

coreApi.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;

    if (!original || status !== 401 || original._retried) {
      return Promise.reject(error);
    }

    original._retried = true;

    try {
      refreshing =
        refreshing ||
        authApi.post("/refresh").finally(() => {
          refreshing = null;
        });

      await refreshing;
      return coreApi(original);
    } catch (refreshError) {
      if (!original._skipAuthRedirect) redirectToLogin();
      return Promise.reject(refreshError);
    }
  },
);

export default coreApi;
