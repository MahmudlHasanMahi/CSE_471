export function errorMessage(err, fallback) {
  const msg = err.response?.data?.message;
  return Array.isArray(msg) ? msg[0] : msg || fallback;
}

// Client routes live under /seller for the seller page and /community otherwise.
export function sectionRoot(pathname) {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return clean === "/seller" || clean.startsWith("/seller/")
    ? "/seller"
    : "/community";
}
