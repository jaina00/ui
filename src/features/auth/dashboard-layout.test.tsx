import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthSessionRedirect } from "./auth-session-redirect";
import { DashboardLayout } from "./dashboard-layout";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/hmrc/obligations",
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

describe("authenticated dashboard layout", () => {
  beforeEach(() => {
    router.replace.mockClear();
    window.history.replaceState(null, "", "/hmrc/obligations?taxYear=2026-27");
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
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
        display_name: "Person",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "Protected content" }),
    ).toBeVisible();
    expect(screen.getByText("Person")).toBeVisible();
    expect(
      screen.getByRole("navigation", { name: "Breadcrumbs" }),
    ).toHaveTextContent("Returns");
    expect(screen.getByRole("button", { name: "Tax" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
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
          display_name: null,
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
        name: "Account menu for person@example.com",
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
      display_name: "One",
    });
    queryClient.setQueryData(["hmrc", "private"], { data: "user-one" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse({
          id: "user-2",
          email: "two@example.com",
          display_name: "Two",
        }),
      ),
    );

    renderLayout(queryClient);
    await screen.findByText("One");
    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });

    await waitFor(() => expect(screen.getByText("Two")).toBeVisible());
    expect(queryClient.getQueryData(["hmrc", "private"])).toBeUndefined();
  });
});
