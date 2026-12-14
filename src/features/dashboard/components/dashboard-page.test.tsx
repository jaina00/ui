import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "./dashboard-page";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const enrolmentId = "11111111-1111-4111-8111-111111111111";
const businessA = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  businessId: "HMRC-A",
  businessType: "self-employment",
  businessName: "Alpha Studio",
  tradingName: "Alpha Studio",
  managed: false,
};
const businessB = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  businessId: "HMRC-B",
  businessType: "self-employment",
  businessName: "Beta Studio",
  tradingName: "Beta Studio",
  managed: false,
};
const property = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  businessId: "HMRC-P",
  businessType: "uk-property",
  businessName: null,
  tradingName: null,
  managed: false,
};
const enrolment = {
  id: enrolmentId,
  taxEntityId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
  displayName: "Personal",
  serviceType: "mtd_income_tax",
  businessDiscoveryStatus: "succeeded",
  managementConfigured: false,
  obligationSyncStatus: "pending",
  legacyBusinessTypes: [],
  connected: true,
};
function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
function setup({
  enrolments = [enrolment],
  businesses = [businessA, businessB, property],
  obligations = [],
  putStatus = "synced",
}: {
  enrolments?: unknown[];
  businesses?: unknown[];
  obligations?: unknown[];
  putStatus?: string;
} = {}) {
  const fetchMock = vi.fn(
    async (...args: [RequestInfo | URL, RequestInit?]) => {
      const url = String(args[0]);
      if (url === "/api/hmrc/enrolments") return json(enrolments);
      if (url.endsWith(`/enrolments/${enrolmentId}/businesses`))
        return json(businesses);
      if (url.includes(`/enrolments/${enrolmentId}/obligations?`))
        return json(obligations);
      if (url.endsWith(`/enrolments/${enrolmentId}/managed-businesses`))
        return json({
          status: putStatus,
          ...(putStatus === "sync_failed"
            ? { error: "hmrc_request_failed" }
            : {}),
        });
      if (url.endsWith(`/enrolments/${enrolmentId}/refresh`))
        return new Response(null, { status: 204 });
      if (url.endsWith("/enrolments/mtd-income-tax/connect"))
        return json({ id: enrolmentId, status: "connected" });
      throw new Error(`Unexpected API request: ${url}`);
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <DashboardPage />
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe("Income Tax dashboard", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    router.replace.mockClear();
  });

  it("starts with Income Tax and calls the common connect endpoint", async () => {
    const fetchMock = setup({ enrolments: [] });
    expect(
      await screen.findByRole("heading", { name: "Choose a tax service" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Set up" }));
    fireEvent.change(screen.getByLabelText("National Insurance number"), {
      target: { value: "qq123456c" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Connect to HMRC" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([url]) => String(url) === "/api/enrolments/mtd-income-tax/connect",
        ),
      ).toBe(true),
    );
    const call = fetchMock.mock.calls.find(
      ([url]) => String(url) === "/api/enrolments/mtd-income-tax/connect",
    );
    expect(JSON.parse((call?.[1] as RequestInit).body as string)).toEqual({
      nino: "QQ123456C",
    });
  });

  it("does not preselect discovered businesses and sends individual UUIDs after review", async () => {
    const fetchMock = setup();
    expect(
      await screen.findByRole("heading", {
        name: "Choose businesses to manage",
      }),
    ).toBeVisible();
    const alpha = screen.getByRole("checkbox", { name: /Alpha Studio/ });
    const beta = screen.getByRole("checkbox", { name: /Beta Studio/ });
    expect(alpha).not.toBeChecked();
    expect(beta).not.toBeChecked();
    fireEvent.click(alpha);
    fireEvent.click(beta);
    fireEvent.click(screen.getByRole("button", { name: "Review selection" }));
    expect(
      screen.getByRole("heading", { name: "Review your businesses" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Confirm selection" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith("/managed-businesses"),
        ),
      ).toBe(true),
    );
    const call = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/managed-businesses"),
    );
    expect(JSON.parse((call?.[1] as RequestInit).body as string)).toEqual({
      businessIds: [businessA.id, businessB.id],
    });
  });

  it("resumes failed discovery with a refresh action", async () => {
    const fetchMock = setup({
      enrolments: [
        { ...enrolment, businessDiscoveryStatus: "failed", connected: true },
      ],
      businesses: [],
    });
    expect(await screen.findByText(/Business discovery failed/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Refresh from HMRC" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith(`/enrolments/${enrolmentId}/refresh`),
        ),
      ).toBe(true),
    );
  });

  it("distinguishes a successful empty discovery", async () => {
    setup({ businesses: [] });
    expect(
      await screen.findByText(
        /HMRC returned no registered Income Tax businesses/,
      ),
    ).toBeVisible();
  });

  it("shows managed counts and keeps unmanaged obligations out", async () => {
    const managedA = { ...businessA, managed: true };
    setup({
      enrolments: [
        {
          ...enrolment,
          managementConfigured: true,
          obligationSyncStatus: "succeeded",
        },
      ],
      businesses: [managedA, businessB],
      obligations: [
        {
          businessId: "HMRC-A",
          businessType: "self-employment",
          obligations: [{ status: "open", due_date: "2027-01-31" }],
        },
        {
          businessId: "HMRC-B",
          businessType: "self-employment",
          obligations: [{ status: "open", due_date: "2027-01-31" }],
        },
      ],
    });
    expect(
      await screen.findByRole("heading", { name: "Managed businesses" }),
    ).toBeVisible();
    const managedCount = screen.getByText("Managed businesses", {
      selector: "p",
    }).parentElement;
    expect(within(managedCount!).getByText("1")).toBeVisible();
    const openCount = screen.getByText("Open obligations").parentElement;
    expect(within(openCount!).getByText("1")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Beta Studio" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Set up" })).toBeVisible();
  });

  it("allows disabling every managed business and reports a retryable sync failure", async () => {
    const fetchMock = setup({
      enrolments: [
        {
          ...enrolment,
          managementConfigured: true,
          obligationSyncStatus: "failed",
        },
      ],
      businesses: [{ ...businessA, managed: true }],
      putStatus: "sync_failed",
    });
    expect(await screen.findByText(/synchronisation failed/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Manage businesses" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Alpha Studio/ }));
    fireEvent.click(screen.getByRole("button", { name: "Review selection" }));
    expect(screen.getByText("No businesses will be managed.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Confirm selection" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith("/managed-businesses"),
        ),
      ).toBe(true),
    );
    const call = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/managed-businesses"),
    );
    expect(JSON.parse((call?.[1] as RequestInit).body as string)).toEqual({
      businessIds: [],
    });
  });
});
