import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { DashboardPage } from "./dashboard-page";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

const enrolmentId = "11111111-1111-4111-8111-111111111111";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderDashboard(
  enrolments: unknown[],
  initialCallbackStatus?: "connected" | "failed",
  obligations: unknown[] = [],
) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === "/api/hmrc/enrolments") return jsonResponse(enrolments);
    if (/^\/api\/hmrc\/enrolments\/[^/]+\/obligations\?/.test(url)) {
      return jsonResponse(obligations);
    }
    if (url.endsWith(`/enrolments/${enrolmentId}/refresh`)) {
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected API request: ${url}`);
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

  it("shows connection status and locally saved deadlines regardless of connection", async () => {
    const fetchMock = renderDashboard(
      [
        {
          id: enrolmentId,
          taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          displayName: "Personal",
          serviceType: "mtd_income_tax",
          configuredBusinessTypes: ["uk-property"],
          connected: true,
        },
        {
          id: "22222222-2222-4222-8222-222222222222",
          taxEntityId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          displayName: "Second",
          serviceType: "mtd_income_tax",
          configuredBusinessTypes: ["uk-property"],
          connected: false,
        },
      ],
      undefined,
      [
        {
          businessType: "uk-property",
          obligations: [
            { status: "open" },
            { status: "fulfilled" },
            { status: "fulfilled" },
          ],
        },
        { businessType: "self-employment", obligations: [{ status: "open" }] },
      ],
    );

    expect(
      await screen.findByRole("heading", { name: "Your tax services" }),
    ).toBeVisible();
    expect(
      await screen.findAllByRole("heading", { name: "MTD for Landlords" }),
    ).toHaveLength(2);
    expect(screen.getByText("Connected")).toBeVisible();
    expect(screen.getByText("Not connected")).toBeVisible();

    const obligationsLinks = screen.getAllByRole("link", {
      name: "View reporting deadlines",
    });
    expect(obligationsLinks).toHaveLength(2);
    expect(obligationsLinks[0]).toHaveAttribute(
      "href",
      `/hmrc/obligations?enrolmentId=${enrolmentId}`,
    );
    expect(obligationsLinks[1]).toHaveAttribute(
      "href",
      "/hmrc/obligations?enrolmentId=22222222-2222-4222-8222-222222222222",
    );
    expect(
      screen.getByRole("button", { name: "Manage services" }),
    ).toBeEnabled();
    const outstanding = await screen.findAllByText("Updates due");
    const completed = screen.getAllByText("Submitted updates");
    expect(outstanding).toHaveLength(2);
    expect(completed).toHaveLength(2);
    expect(outstanding[0].parentElement).toHaveTextContent("1");
    expect(completed[0].parentElement).toHaveTextContent("2");
    expect(
      screen.getByRole("button", { name: "Connect to HMRC" }),
    ).toHaveAttribute("type", "submit");
    expect(
      fetchMock.mock.calls.some(
        ([url]) => String(url) === "/api/hmrc/enrolments",
      ),
    ).toBe(true);
  });

  it("displays successful callback feedback and clears the callback query", async () => {
    renderDashboard(
      [
        {
          id: enrolmentId,
          taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          displayName: "Personal",
          serviceType: "mtd_income_tax",
          configuredBusinessTypes: ["uk-property"],
          connected: true,
        },
      ],
      "connected",
    );

    expect(
      await screen.findByText("HMRC connected successfully"),
    ).toBeVisible();
    expect(router.replace).toHaveBeenCalledWith("/dashboard", {
      scroll: false,
    });
  });

  it("shows failure feedback when HMRC authorisation did not complete", async () => {
    renderDashboard(
      [
        {
          id: enrolmentId,
          taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          displayName: "Personal",
          serviceType: "mtd_income_tax",
          configuredBusinessTypes: ["uk-property"],
          connected: false,
        },
      ],
      "failed",
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "HMRC connection was not completed",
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
        configuredBusinessTypes: ["uk-property"],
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

  it("does not present an empty local reporting-deadline cache as zero counts", async () => {
    renderDashboard([
      {
        id: enrolmentId,
        taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        displayName: "Personal",
        serviceType: "mtd_income_tax",
        configuredBusinessTypes: ["uk-property"],
        connected: true,
      },
    ]);

    expect(
      await screen.findByText(
        "No UK property reporting deadlines are saved yet.",
      ),
    ).toBeVisible();
    expect(screen.queryByText("0", { exact: true })).not.toBeInTheDocument();
  });

  it("shows the welcome service selection when there are no configured services", async () => {
    renderDashboard([]);

    expect(
      await screen.findByRole("heading", { name: "Welcome to RealBalance" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Let's get your tax services set up. Select the services you would like to manage.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Set up" })).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Coming soon" })).toHaveLength(
      4,
    );
  });

  it("keeps landlord setup available for a self-employment-only enrolment", async () => {
    renderDashboard([
      {
        id: enrolmentId,
        taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        displayName: "Personal",
        serviceType: "mtd_income_tax",
        configuredBusinessTypes: ["self-employment"],
        connected: true,
      },
    ]);
    expect(await screen.findByRole("button", { name: "Set up" })).toBeEnabled();
    expect(screen.getAllByRole("button", { name: "Coming soon" })).toHaveLength(
      4,
    );
  });

  it("connects the landlord journey with one product-specific request", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url === "/api/hmrc/enrolments") return jsonResponse([]);
        if (url === "/api/enrolments/mtd-landlords/connect") {
          return init?.body === JSON.stringify({ nino: "AB123456C" })
            ? jsonResponse({
                id: enrolmentId,
                status: "sync_failed",
                error: "hmrc_no_matching_businesses",
              })
            : jsonResponse(
                { error: "invalid_nino", message: "Provide a valid NINO" },
                400,
              );
        }
        throw new Error(`Unexpected API request: ${url}`);
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={queryClient}>
        <DashboardPage />
      </QueryClientProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Set up" }));
    expect(
      screen.getByRole("heading", { name: "Taxpayer details" }),
    ).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      screen.getByText(
        "Enter your National Insurance number so we can retrieve your rental income reporting deadlines when you connect to HMRC.",
      ),
    ).toBeVisible();
    expect(screen.getByText("For example, QQ 12 34 56 C")).toBeVisible();
    expect(
      screen.getByText(
        "You must be registered for Making Tax Digital with HMRC before submitting updates.",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Sign up for Making Tax Digital" }),
    ).toHaveAttribute(
      "href",
      "https://www.gov.uk/guidance/sign-up-for-making-tax-digital-for-income-tax",
    );
    expect(
      screen.getByRole("link", { name: "Sign up for Making Tax Digital" }),
    ).toHaveAttribute("target", "_blank");

    fireEvent.change(screen.getByLabelText("National Insurance number"), {
      target: { value: "invalid" },
    });
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Connect to HMRC" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Provide a valid NINO",
    );

    await user.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.change(screen.getByLabelText("National Insurance number"), {
      target: { value: "ab123456c" },
    });
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByRole("heading", { name: "Connect to HMRC" }),
    ).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      screen.getByText(
        "Connect your HMRC account to retrieve your rental income reporting deadlines and submit Making Tax Digital updates.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(
        "You will be redirected to HMRC's website to sign in and authorise RealBalance.",
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Go to dashboard" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(/connection is optional/i),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Connect to HMRC" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "no matching UK property business",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/enrolments/mtd-landlords/connect",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ nino: "AB123456C" }),
      }),
    );
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("shows the dashboard when an existing HMRC connection synchronises successfully", async () => {
    let connected = false;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/hmrc/enrolments") {
        return jsonResponse(
          connected
            ? [
                {
                  id: enrolmentId,
                  taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                  displayName: "Personal",
                  serviceType: "mtd_income_tax",
                  configuredBusinessTypes: ["uk-property"],
                  connected: true,
                },
              ]
            : [],
        );
      }
      if (url === "/api/enrolments/mtd-landlords/connect") {
        connected = true;
        return jsonResponse({ id: enrolmentId, status: "connected" });
      }
      if (url.includes("/obligations?")) return jsonResponse([]);
      throw new Error(`Unexpected API request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <DashboardPage />
      </QueryClientProvider>,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Set up" }),
    );
    fireEvent.change(screen.getByLabelText("National Insurance number"), {
      target: { value: "AB123456C" },
    });
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Connect to HMRC" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();
    expect(router.replace).toHaveBeenCalledWith("/dashboard");
  });

  it("marks the configured service in Manage services without offering duplicate setup", async () => {
    renderDashboard([
      {
        id: enrolmentId,
        taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        displayName: "Personal",
        serviceType: "mtd_income_tax",
        configuredBusinessTypes: ["uk-property"],
        connected: false,
      },
    ]);

    await userEvent.click(
      await screen.findByRole("button", { name: "Manage services" }),
    );
    expect(
      screen.getByRole("heading", { name: "Manage services" }),
    ).toBeVisible();
    expect(screen.getByText("Already part of your tax services")).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Coming soon" })).toHaveLength(
      4,
    );
    expect(
      screen.getByRole("button", { name: "Back to dashboard" }),
    ).toBeEnabled();
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Set up" })).toBeNull();
    });
  });

  it("offers reauthorisation after a manual refresh reports an expired grant", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/hmrc/enrolments") {
        return jsonResponse([
          {
            id: enrolmentId,
            taxEntityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            displayName: "Personal",
            serviceType: "mtd_income_tax",
            configuredBusinessTypes: ["uk-property"],
            connected: true,
          },
        ]);
      }
      if (url.startsWith(`/api/hmrc/enrolments/${enrolmentId}/obligations?`)) {
        return jsonResponse([]);
      }
      if (url.endsWith(`/enrolments/${enrolmentId}/refresh`)) {
        return jsonResponse(
          {
            error: "hmrc_reauthorization_required",
            message: "HMRC authorisation has expired.",
          },
          409,
        );
      }
      throw new Error(`Unexpected API request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <DashboardPage />
      </QueryClientProvider>,
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Refresh from HMRC" }),
    );
    expect(await screen.findByText("Reauthorisation required")).toBeVisible();
    const reconnect = screen.getByRole("button", {
      name: "Reconnect to HMRC",
    });
    expect(reconnect.closest("form")).toHaveAttribute(
      "action",
      "/api/hmrc/oauth/start",
    );
    expect(
      reconnect.closest("form")?.querySelector('input[name="enrolment_id"]'),
    ).toHaveAttribute("value", enrolmentId);
  });
});
