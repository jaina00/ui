"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import { logout } from "./api";
import { useAuthenticatedUser } from "./use-authenticated-user";

function LoadingAuth() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <div role="status" className="text-muted-foreground text-sm">
        Checking your session...
      </div>
    </main>
  );
}

export function DashboardLayout({
  children,
  dashboardPreview = false,
}: {
  children: ReactNode;
  dashboardPreview?: boolean;
}) {
  const pathname = usePathname();
  const preview = dashboardPreview && pathname === "/dashboard";
  const {
    data: user,
    error,
    isPending,
    refetch,
  } = useAuthenticatedUser(!preview);
  const queryClient = useQueryClient();
  const router = useRouter();
  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.clear();
      router.replace("/login");
    },
  });

  useEffect(() => {
    if (!preview && error instanceof ApiRequestError && error.status === 401) {
      const returnTo = `${window.location.pathname}${window.location.search}`;
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [error, preview, router]);

  if (
    !preview &&
    (isPending || (error instanceof ApiRequestError && error.status === 401))
  ) {
    return <LoadingAuth />;
  }

  if (!preview && (error || !user)) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <section
          role="alert"
          className="bg-card max-w-md space-y-4 rounded-xl border p-6"
        >
          <h1 className="font-semibold">Unable to verify your account</h1>
          <p className="text-muted-foreground text-sm">
            {error?.message ?? "The account is unavailable."}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="bg-brand-navy flex min-h-16 items-center justify-between gap-4 px-4 text-white sm:px-8">
        <nav
          aria-label="Main navigation"
          className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1 py-3"
        >
          <Link href="/dashboard" className="font-semibold tracking-wide">
            RealBalance
          </Link>
          <Link
            href="/hmrc/obligations"
            aria-current={pathname === "/hmrc/obligations" ? "page" : undefined}
            className="text-sm text-white/80 hover:text-white aria-[current=page]:text-white aria-[current=page]:underline"
          >
            Returns
          </Link>
        </nav>
        {!preview && (
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-white/80 sm:inline">
              {user?.display_name || user?.email}
            </span>
            <Button
              type="button"
              variant="outline"
              className="border-white/30 bg-transparent text-white hover:border-white hover:bg-white/10 hover:text-white"
              disabled={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
            >
              {logoutMutation.isPending ? "Signing out..." : "Sign out"}
            </Button>
          </div>
        )}
      </header>
      {logoutMutation.error && (
        <p
          role="alert"
          className="text-destructive px-4 pt-3 text-center text-sm"
        >
          {logoutMutation.error.message}
        </p>
      )}
      {children}
    </div>
  );
}
