import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import coreApi from "./api";

async function fetchSession({ skipAuthRedirect }) {
  const { data } = await coreApi.get("/profiles/me", {
    _skipAuthRedirect: skipAuthRedirect,
  });
  return data;
}

export function useSession({ skipAuthRedirect = false } = {}) {
  return useQuery({
    queryKey: ["session"],
    queryFn: () => fetchSession({ skipAuthRedirect }),
    retry: false,
    staleTime: 30_000,
  });
}

export function useRequireAuth() {
  const session = useSession();

  useEffect(() => {
    if (session.isError) {
      window.location.replace("/login/");
    }
  }, [session.isError]);

  return session;
}

export function useRedirectIfAuthenticated() {
  const session = useSession({ skipAuthRedirect: true });
  const isAuthenticated = Boolean(session.data);

  useEffect(() => {
    if (isAuthenticated) {
      window.location.replace("/home/");
    }
  }, [isAuthenticated]);

  return { ...session, isAuthenticated };
}
