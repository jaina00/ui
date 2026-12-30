import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthSessionRedirect } from "./auth-session-redirect";
import { DashboardLayout, useWorkspaceSelection } from "./dashboard-layout";
import { apiRequest } from "@/lib/api/client";
import { listWorkspaces } from "@/features/workspaces/api";

vi.mock("@/features/workspaces/api", () => ({
  ACTIVE_WORKSPACE_KEY: "realbalance-active-workspace-id",
  listWorkspaces: vi.fn(async () => []),
}));

const { router } = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn(), pathname: "/hmrc/obligations" },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => router.pathname,
}));

function renderLayout(
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) {
  const result = render(
    <QueryClientProvider client={queryClient}>
      <AuthSessionRedirect />
      <DashboardLayout>
        <h1>Protected content</h1>
      </DashboardLayout>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function PropertyReadProbe() {
  const workspace = useWorkspaceSelection();
  const { data } = useQuery({
    queryKey: ["property", workspace?.id, "switch-probe"],
    queryFn: () =>
      apiRequest<{ name: string }>("properties/switch-probe", {
        headers: { "X-Workspace-Id": workspace!.id },
      }),
    enabled: !!workspace,
  });
  return <p>{data?.name ?? "Loading property"}</p>;
}

function WorkspaceWriteProbe({ write }: { write: () => Promise<void> }) {
  const mutation = useMutation({
    mutationKey: ["workspace-write"],
    mutationFn: write,
  });
  return <button onClick={() => mutation.mutate()}>Save property</button>;
}

describe("authenticated dashboard layout", () => {
  beforeEach(() => {
    router.replace.mockClear();
    router.push.mockClear();
    router.pathname = "/hmrc/obligations";
    window.sessionStorage.clear();
    vi.mocked(listWorkspaces).mockResolvedValue([]);
    window.history.replaceState(null, "", "/hmrc/obligations?taxYear=2026-27");
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("uses the current browser URL when an unauthorised event occurs", () => {
    render(<AuthSessionRedirect />);
    router.pathname = "/stale-route";
    window.history.replaceState(
      null,
      "",
      "/properties/mortgages/42?tab=details",
    );
    act(() => window.dispatchEvent(new Event("auth:unauthorized")));
    expect(router.replace).toHaveBeenCalledWith(
      "/login?returnTo=%2Fproperties%2Fmortgages%2F42%3Ftab%3Ddetails",
    );
    router.replace.mockClear();
    window.history.replaceState(null, "", "/login");
    act(() => window.dispatchEvent(new Event("auth:unauthorized")));
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("waits for /me before rendering protected pages", async () => {
    let resolveResponse!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveResponse = resolve;
          }),
      ),
    );

    renderLayout();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking your session",
    );
    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).toBeNull();

    resolveResponse(
      jsonResponse({
        id: "user-1",
        email: "person@example.com",
        first_name: "Person",
        middle_names: null,
        last_name: "Example",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Protected content" }),
    ).toBeVisible();
    expect(screen.getByText("Person Example")).toBeVisible();
    expect(
      screen.getByRole("navigation", { name: "Breadcrumbs" }),
    ).toHaveTextContent("Returns");
    expect(screen.getByRole("button", { name: "Tax" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("requires an explicit workspace choice even with one membership", async () => {
    vi.mocked(listWorkspaces).mockResolvedValue([
      {
        id: "workspace-1",
        name: "First",
        role: "owner",
        createdAt: "2026-01-01",
      },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          id: "user-1",
          email: "person@example.com",
          first_name: "Person",
          middle_names: null,
          last_name: "Example",
        }),
      ),
    );
    renderLayout();
    const select = await screen.findByRole("combobox", { name: "Workspace" });
    expect(select).toHaveValue("");
    expect(
      window.sessionStorage.getItem("realbalance-active-workspace-id"),
    ).toBeNull();
    await userEvent.setup().selectOptions(select, "workspace-1");
    expect(
      window.sessionStorage.getItem("realbalance-active-workspace-id"),
    ).toBe("workspace-1");
  });

  it("keeps a previous workspace's delayed read out of the selected workspace", async () => {
    const workspaces = [
      {
        id: "workspace-a",
        name: "A",
        role: "owner" as const,
        createdAt: "2026-01-01",
      },
      {
        id: "workspace-b",
        name: "B",
        role: "full_access" as const,
        createdAt: "2026-01-02",
      },
    ];
    vi.mocked(listWorkspaces).mockResolvedValue(workspaces);
    sessionStorage.setItem("realbalance-workspace:user-1", "workspace-a");
    let finishOldRead!: (response: Response) => void;
    const fetchMock = vi.fn((url: string) => {
      if (url === "/api/auth/me")
        return Promise.resolve(
          jsonResponse({
            id: "user-1",
            email: "person@example.com",
            first_name: "Person",
            middle_names: null,
            last_name: "Example",
          }),
        );
      if (
        sessionStorage.getItem("realbalance-active-workspace-id") ===
        "workspace-a"
      )
        return new Promise<Response>((resolve) => {
          finishOldRead = resolve;
        });
      return Promise.resolve(jsonResponse({ name: "Property B" }));
    });
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <DashboardLayout>
          <PropertyReadProbe />
        </DashboardLayout>
      </QueryClientProvider>,
    );
    const select = await screen.findByRole("combobox", { name: "Workspace" });
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/properties/switch-probe",
        expect.anything(),
      ),
    );
    await userEvent.setup().selectOptions(select, "workspace-b");
    expect(router.push).toHaveBeenCalledWith("/home");
    expect(await screen.findByText("Property B")).toBeVisible();
    await act(async () => finishOldRead(jsonResponse({ name: "Property A" })));
    expect(screen.getByText("Property B")).toBeVisible();
    expect(screen.queryByText("Property A")).toBeNull();
    expect(
      queryClient.getQueryData(["property", "workspace-b", "switch-probe"]),
    ).toEqual({ name: "Property B" });
    expect(
      queryClient.getQueryData(["property", "workspace-a", "switch-probe"]),
    ).not.toEqual({ name: "Property B" });
  });

  it("navigates away from a property detail when switching workspaces without clearing taxpayer data", async () => {
    router.pathname = "/properties/old-property";
    vi.mocked(listWorkspaces).mockResolvedValue([
      { id: "workspace-a", name: "A", role: "owner", createdAt: "2026-01-01" },
      {
        id: "workspace-b",
        name: "B",
        role: "full_access",
        createdAt: "2026-01-02",
      },
    ]);
    sessionStorage.setItem("realbalance-workspace:user-1", "workspace-a");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          id: "user-1",
          email: "person@example.com",
          first_name: "Person",
          middle_names: null,
          last_name: "Example",
        }),
      ),
    );
    const { queryClient } = renderLayout();
    queryClient.setQueryData(["hmrc", "private"], { value: "taxpayer data" });
    queryClient.setQueryData(["properties", "workspace-a", "home-count"], {
      total: 2,
    });
    queryClient.setQueryData(["properties", "workspace-b", "home-count"], {
      total: 5,
    });
    const select = await screen.findByRole("combobox", { name: "Workspace" });
    await waitFor(() => expect(select).toHaveValue("workspace-a"));
    await userEvent.setup().selectOptions(select, "workspace-b");
    expect(router.push).toHaveBeenCalledWith("/home");
    expect(queryClient.getQueryData(["hmrc", "private"])).toEqual({
      value: "taxpayer data",
    });
    expect(
      queryClient.getQueryData(["properties", "workspace-a", "home-count"]),
    ).toEqual({ total: 2 });
    expect(
      queryClient.getQueryData(["properties", "workspace-b", "home-count"]),
    ).toEqual({ total: 5 });
  });

  it("disables workspace switching while a property write is pending", async () => {
    vi.mocked(listWorkspaces).mockResolvedValue([
      { id: "workspace-a", name: "A", role: "owner", createdAt: "2026-01-01" },
      {
        id: "workspace-b",
        name: "B",
        role: "full_access",
        createdAt: "2026-01-02",
      },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          id: "user-1",
          email: "person@example.com",
          first_name: "Person",
          middle_names: null,
          last_name: "Example",
        }),
      ),
    );
    let finishWrite!: () => void;
    const write = () =>
      new Promise<void>((resolve) => {
        finishWrite = resolve;
      });
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <DashboardLayout>
          <WorkspaceWriteProbe write={write} />
        </DashboardLayout>
      </QueryClientProvider>,
    );
    const select = await screen.findByRole("combobox", { name: "Workspace" });
    await userEvent.setup().selectOptions(select, "workspace-a");
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Save property" }));
    await waitFor(() => expect(select).toBeDisabled());
    finishWrite();
    await waitFor(() => expect(select).toBeEnabled());
  });

  it("redirects invalid sessions to login with the requested internal page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: "session_expired",
            message: "Your session expired",
          },
          401,
        ),
      ),
    );

    renderLayout();

    await waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith(
        "/login?returnTo=%2Fhmrc%2Fobligations%3FtaxYear%3D2026-27",
      ),
    );
    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).toBeNull();
  });

  it("clears cached data and logs out after the backend revokes the session", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({
          id: "user-1",
          email: "person@example.com",
          first_name: "Person",
          middle_names: null,
          last_name: "Example",
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    const { queryClient } = renderLayout();
    await screen.findByRole("heading", { name: "Protected content" });
    queryClient.setQueryData(["hmrc", "private"], { data: "user-specific" });
    await user.click(
      screen.getByRole("button", {
        name: "Account menu for Person Example",
      }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/login"));
    expect(queryClient.getQueryData(["hmrc", "private"])).toBeUndefined();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/auth/logout",
      expect.objectContaining({
        method: "POST",
        credentials: "same-origin",
      }),
    );
  });

  it("clears user-specific query data when the authenticated identity changes", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    queryClient.setQueryData(["auth", "me"], {
      id: "user-1",
      email: "one@example.com",
      first_name: "One",
      middle_names: null,
      last_name: "Example",
    });
    queryClient.setQueryData(["hmrc", "private"], { data: "user-one" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          id: "user-2",
          email: "two@example.com",
          first_name: "Two",
          middle_names: null,
          last_name: "Example",
        }),
      ),
    );

    renderLayout(queryClient);
    await screen.findByText("One Example");
    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });

    await waitFor(() => expect(screen.getByText("Two Example")).toBeVisible());
    expect(queryClient.getQueryData(["hmrc", "private"])).toBeUndefined();
  });
});
