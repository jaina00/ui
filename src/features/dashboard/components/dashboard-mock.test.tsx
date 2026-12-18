import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "./dashboard-page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
function show(
  scenario: Parameters<typeof DashboardPage>[0]["mockScenario"] = "both",
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <DashboardPage mockScenario={scenario} />
    </QueryClientProvider>,
  );
}

describe("development dashboard preview", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the complete default scenario without a backend request", async () => {
    const fetchMock = vi.fn(() =>
      Promise.reject(new Error("Unexpected backend request")),
    );
    vi.stubGlobal("fetch", fetchMock);
    show();
    expect(await screen.findByText("Abhishek Jain")).toBeVisible();
    expect(
      screen.getByText(/Development preview · both scenario/),
    ).toBeVisible();
    expect(await screen.findByText("3 overdue")).toBeVisible();
    expect(screen.getByText("2 due soon")).toBeVisible();
    expect(screen.getAllByText(/Due in 23 days/).length).toBeGreaterThanOrEqual(
      2,
    );
    expect(
      screen.getAllByText(/7 February 2027/).length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Tax year 2026–27")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Company X" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Set up" })).toBeDisabled();
    expect(
      screen.queryByRole("link", { name: "View returns" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Income Tax actions" }));
    expect(
      screen.getByRole("menuitem", { name: "Sync with HMRC" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("menuitem", { name: "Manage businesses" }),
    ).toBeDisabled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders empty and reauthorisation scenarios without real actions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("Unexpected backend request"))),
    );
    const view = show("no-managed");
    expect(
      await screen.findByText("No businesses are managed yet."),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Attention required" }),
    ).not.toBeInTheDocument();
    view.unmount();
    show("reauthorisation-required");
    expect(
      await screen.findByRole("button", { name: "Reconnect to HMRC" }),
    ).toBeDisabled();
    await waitFor(() =>
      expect(screen.getByText("Abhishek Jain")).toBeVisible(),
    );
  });
});
