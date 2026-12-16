"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Bell, ChevronRight, CircleHelp, Menu } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import { logout } from "./api";
import { pageNames } from "./navigation";
import { SidebarNavigation } from "./sidebar-navigation";
import { useAuthenticatedUser } from "./use-authenticated-user";

function LoadingAuth() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <div role="status" className="text-app-secondary text-sm">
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const wasMobileOpen = useRef(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  useEffect(() => {
    if (wasMobileOpen.current && !mobileOpen) menuButtonRef.current?.focus();
    wasMobileOpen.current = mobileOpen;
  }, [mobileOpen]);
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
  )
    return <LoadingAuth />;
  if (!preview && (error || !user))
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <section
          role="alert"
          className="bg-card max-w-md space-y-4 rounded-xl border p-6"
        >
          <h1 className="font-medium">Unable to verify your account</h1>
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

  const crumbs = pageNames[pathname] ?? ["Home"];
  return (
    <div className="authenticated-app flex min-h-dvh min-w-0">
      <SidebarNavigation
        key={pathname}
        user={user}
        open={mobileOpen}
        onClose={closeMobile}
        onSignOut={() => logoutMutation.mutate()}
        signingOut={logoutMutation.isPending}
      />
      <div className="min-w-0 flex-1" inert={mobileOpen}>
        <header className="bg-background border-app-border sticky top-0 z-30 flex h-[60px] items-center justify-between gap-4 border-b px-5 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={menuButtonRef}
              type="button"
              className="text-app-foreground hover:bg-app-subtle -ml-2 flex size-10 items-center justify-center rounded-lg lg:hidden"
              aria-label="Open navigation"
              aria-controls="app-sidebar"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu aria-hidden="true" className="size-5" />
            </button>
            <nav
              aria-label="Breadcrumbs"
              className="text-app-secondary flex min-w-0 items-center gap-2 text-[13px]"
            >
              {crumbs.map((crumb, index) => (
                <span key={crumb} className="flex min-w-0 items-center gap-2">
                  {index > 0 && (
                    <ChevronRight
                      aria-hidden="true"
                      className="size-3.5 shrink-0"
                    />
                  )}
                  <span
                    aria-current={
                      index === crumbs.length - 1 ? "page" : undefined
                    }
                    className={`truncate ${index === crumbs.length - 1 ? "text-app-foreground font-medium" : ""}`}
                  >
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled
              aria-label="Help"
              className="text-app-secondary flex size-9 items-center justify-center rounded-lg disabled:cursor-default"
            >
              <CircleHelp
                aria-hidden="true"
                className="size-[18px] stroke-[1.7]"
              />
            </button>
            <button
              type="button"
              disabled
              aria-label="Notifications"
              className="text-app-secondary flex size-9 items-center justify-center rounded-lg disabled:cursor-default"
            >
              <Bell aria-hidden="true" className="size-[18px] stroke-[1.7]" />
            </button>
          </div>
        </header>
        {logoutMutation.error && (
          <p role="alert" className="text-destructive px-6 pt-3 text-sm">
            {logoutMutation.error.message}
          </p>
        )}
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
