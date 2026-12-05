"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";

export function AuthSessionRedirect() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    function redirectToLogin() {
      if (pathname === "/login" || pathname === "/register") return;
      const returnTo = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }

    window.addEventListener("auth:unauthorized", redirectToLogin);
    return () =>
      window.removeEventListener("auth:unauthorized", redirectToLogin);
  }, [pathname, router]);

  return null;
}
