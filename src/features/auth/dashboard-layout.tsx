"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { Bell, ChevronRight, CircleHelp, Menu } from "lucide-react";
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ApiRequestError } from "@/lib/api/client";
import { logout } from "./api";
import { pageNames } from "./navigation";
import { SidebarNavigation } from "./sidebar-navigation";
import { useAuthenticatedUser } from "./use-authenticated-user";
import {
  ACTIVE_WORKSPACE_KEY,
  listWorkspaces,
  type Workspace,
} from "@/features/workspaces/api";

export const WorkspaceSelectionContext = createContext<Workspace | null>(null);

export const useWorkspaceSelection = () =>
  useContext(WorkspaceSelectionContext);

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
  const pendingWorkspaceWrites = useIsMutating({
    mutationKey: ["workspace-write"],
  });
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const userId = user?.id;
  const {
    data: workspaces,
    error: workspaceError,
    refetch: refetchWorkspaces,
  } = useQuery({
    queryKey: ["workspaces", userId],
    queryFn: listWorkspaces,
    enabled: !!user && !preview,
    retry: false,
  });
  useEffect(() => {
    if (!userId || !workspaces) return;
    const saved = window.sessionStorage.getItem(
      `realbalance-workspace:${userId}`,
    );
    const selected = workspaces.some((workspace) => workspace.id === saved)
      ? saved
      : null;
    window.sessionStorage.removeItem(ACTIVE_WORKSPACE_KEY);
    if (selected) window.sessionStorage.setItem(ACTIVE_WORKSPACE_KEY, selected);
    let active = true;
    queueMicrotask(() => {
      if (active) setWorkspaceId(selected);
    });
    return () => {
      active = false;
    };
  }, [userId, workspaces]);
  const selectWorkspace = (id: string) => {
    if (
      pendingWorkspaceWrites > 0 ||
      id === workspaceId ||
      !user ||
      !workspaces?.some((workspace) => workspace.id === id)
    )
      return;
    window.sessionStorage.setItem(`realbalance-workspace:${user.id}`, id);
    window.sessionStorage.setItem(ACTIVE_WORKSPACE_KEY, id);
    setWorkspaceId(id);
    if (workspaceId) router.push("/home");
  };
  const selectedWorkspace =
    workspaces?.find((workspace) => workspace.id === workspaceId) ?? null;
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
      window.sessionStorage.removeItem(ACTIVE_WORKSPACE_KEY);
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

  const crumbs =
    pageNames[pathname] ??
    (pathname.startsWith("/properties/mortgages/")
      ? ["Properties", "Mortgages", "Mortgage details"]
      : pathname.startsWith("/properties/ownership/")
        ? ["Properties", "Ownership", "Ownership structure"]
        : pathname.startsWith("/properties/")
          ? ["Properties", "Property details"]
          : ["Home"]);
  return (
    <div className="authenticated-app flex min-h-dvh min-w-0">
      <SidebarNavigation
        restrictedPropertyAccess={
          selectedWorkspace?.role === "restricted_access"
        }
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
            {!preview && workspaces && (
              <label className="text-app-secondary mr-2 flex items-center gap-2 text-xs font-semibold">
                <span className="hidden sm:inline">Workspace</span>
                <select
                  aria-label="Workspace"
                  className="border-app-border bg-background text-app-foreground max-w-40 min-w-28 rounded-md border px-2 py-1.5 text-sm"
                  value={workspaceId ?? ""}
                  disabled={pendingWorkspaceWrites > 0}
                  onChange={(event) => selectWorkspace(event.target.value)}
                >
                  <option value="">Choose workspace</option>
                  {workspaces.map((workspace) => (
                    <option key={workspace.id} value={workspace.id}>
                      {workspace.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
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
        {(pathname.startsWith("/properties") ||
          pathname.startsWith("/settings")) &&
        !preview &&
        !selectedWorkspace ? (
          <main className="mx-auto max-w-xl px-5 py-12" role="status">
            <h1 className="text-app-foreground text-xl font-medium">
              Choose a workspace
            </h1>
            <p className="text-app-secondary mt-2 text-sm">
              Select a workspace above to manage its properties.
            </p>
            {workspaceError && (
              <button
                type="button"
                className="text-app-accent mt-3 text-sm"
                onClick={() => void refetchWorkspaces()}
              >
                Unable to load workspaces. Try again
              </button>
            )}
          </main>
        ) : (
          <WorkspaceSelectionContext.Provider value={selectedWorkspace}>
            <div className="min-w-0" key={workspaceId ?? "none"}>
              {children}
            </div>
          </WorkspaceSelectionContext.Provider>
        )}
      </div>
    </div>
  );
}
