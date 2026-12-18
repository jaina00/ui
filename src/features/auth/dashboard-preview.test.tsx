import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardLayout } from "./dashboard-layout";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/dashboard",
}));

describe("development dashboard preview layout", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the dashboard without an auth request while preview is enabled", () => {
    const fetchMock = vi.fn(() =>
      Promise.reject(new Error("Unexpected backend request")),
    );
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <DashboardLayout dashboardPreview>
          <h1>Dashboard preview</h1>
        </DashboardLayout>
      </QueryClientProvider>,
    );
    expect(
      screen.getByRole("heading", { name: "Dashboard preview" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Sign out" }),
    ).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
