import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "./dashboard-page";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

const enrolmentId = "11111111-1111-4111-8111-111111111111";

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function renderDashboard(
  enrolments: unknown[],
  initialCallbackStatus?: "connected" | "failed",
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    expect(String(input)).toBe("/api/hmrc/enrolments");
    return jsonResponse(enrolments);
  });
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <DashboardPage initialCallbackStatus={initialCallbackStatus} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe("tax services dashboard", () => {
  beforeEach(() => {
    router.replace.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shows connection status and only enables obligations for connected enrolments", async () => {
    const fetchMock = renderDashboard([
      {
        id: enrolmentId,
        taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        displayName: "Personal",
        serviceType: "mtd_income_tax",
        connected: true,
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        taxEntityId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        displayName: "Second",
        serviceType: "mtd_income_tax",
        connected: false,
      },
    ]);

    expect(
      await screen.findByRole("heading", { name: "Your tax services" }),
    ).toBeVisible();
    expect(
      await screen.findAllByRole("heading", { name: "MTD Income Tax" }),
    ).toHaveLength(2);
    expect(screen.getByText("Connected")).toBeVisible();
    expect(screen.getByText("Not connected")).toBeVisible();

    const obligationsLink = screen.getByRole("link", {
      name: "View obligations",
    });
    expect(obligationsLink).toHaveAttribute(
      "href",
      `/hmrc/obligations?enrolmentId=${enrolmentId}`,
    );
    expect(
      screen.getByRole("button", { name: "View businesses" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Manage HMRC connection" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Add tax service.*Coming soon/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Connect to HMRC" }),
    ).toHaveAttribute("type", "submit");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/api/hmrc/enrolments");
  });

  it("displays temporary callback feedback and clears the callback query", async () => {
    vi.useFakeTimers();
    renderDashboard([], "connected");

    expect(screen.getByText("HMRC connected successfully")).toBeVisible();
    expect(router.replace).toHaveBeenCalledWith("/dashboard", {
      scroll: false,
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(
      screen.queryByText("HMRC connected successfully"),
    ).not.toBeInTheDocument();
  });

  it("shows failure feedback when HMRC authorisation did not complete", async () => {
    renderDashboard([], "failed");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "HMRC connection failed",
    );
    expect(router.replace).toHaveBeenCalledWith("/dashboard", {
      scroll: false,
    });
  });

  it("offers a connect action when the backend reports an unconnected enrolment", async () => {
    renderDashboard([
      {
        id: enrolmentId,
        taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        displayName: "Personal",
        serviceType: "mtd_income_tax",
        connected: false,
      },
    ]);

    const connect = await screen.findByRole("button", {
      name: "Connect to HMRC",
    });
    expect(connect).toBeEnabled();
    expect(connect.closest("form")).toHaveAttribute(
      "action",
      "/api/hmrc/oauth/start",
    );
    expect(
      connect.closest("form")?.querySelector('input[name="enrolment_id"]'),
    ).toHaveAttribute("value", enrolmentId);
  });
});
