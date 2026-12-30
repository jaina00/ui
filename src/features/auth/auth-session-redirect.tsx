"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function AuthSessionRedirect() {
  const router = useRouter();

  useEffect(() => {
    function redirectToLogin() {
      if (
        window.location.pathname === "/login" ||
        window.location.pathname === "/register"
      )
        return;
      const returnTo = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }

    window.addEventListener("auth:unauthorized", redirectToLogin);
    return () =>
      window.removeEventListener("auth:unauthorized", redirectToLogin);
  }, [router]);

  return null;
}
