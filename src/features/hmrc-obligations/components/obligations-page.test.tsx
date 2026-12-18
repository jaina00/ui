import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ObligationsPage } from "./obligations-page";

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const enrolmentId = "11111111-1111-4111-8111-111111111111";
const businessA = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  businessId: "HMRC-A",
  businessType: "self-employment",
  businessName: "Alpha Studio",
  tradingName: "Alpha Studio",
  managed: true,
};
const businessB = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  businessId: "HMRC-B",
  businessType: "self-employment",
  businessName: "Beta Studio",
  tradingName: "Beta Studio",
  managed: false,
};
const obligation = {
  period_start: "2026-04-06",
  period_end: "2026-07-05",
  due_date: "2026-08-07",
  status: "open",
  received_date: null,
};
const enrolment = {
  id: enrolmentId,
  taxEntityId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  displayName: "Personal",
  serviceType: "mtd_income_tax",
  managementConfigured: true,
  obligationSyncStatus: "succeeded",
  connected: true,
};
function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
function renderPage({
  enrolments = [enrolment],
  businesses = [businessA, businessB],
  groups = [
    {
      businessId: "HMRC-A",
      businessType: "self-employment",
      obligations: [obligation],
    },
    {
      businessId: "HMRC-B",
      businessType: "self-employment",
      obligations: [obligation],
    },
  ],
  initialBusinessId,
}: {
  enrolments?: unknown[];
  businesses?: unknown[];
  groups?: unknown[];
  initialBusinessId?: string;
} = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === "/api/hmrc/enrolments") return json(enrolments);
    if (url.endsWith(`/enrolments/${enrolmentId}/businesses`))
      return json(businesses);
    if (url.includes(`/enrolments/${enrolmentId}/obligations?`))
      return json(groups);
    if (url.endsWith(`/enrolments/${enrolmentId}/refresh`))
      return new Response(null, { status: 204 });
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <ObligationsPage initialBusinessId={initialBusinessId} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe("Income Tax returns", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows locally persisted managed obligations and trading names", async () => {
    const fetchMock = renderPage();
    expect(
      await screen.findByRole("heading", { name: "Alpha Studio" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Income Tax returns" }),
    ).toBeVisible();
    expect(
      screen.getByRole("combobox", { name: "Filter returns" }),
    ).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Income Tax returns" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Beta Studio" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "07/08/2026" })).toBeVisible();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes(`/enrolments/${enrolmentId}/obligations?`),
      ),
    ).toBe(true);
  });

  it("can show historical obligations for a disabled business by UUID", async () => {
    renderPage({ initialBusinessId: businessB.id });
    expect(
      await screen.findByRole("heading", { name: "Beta Studio" }),
    ).toBeVisible();
    expect(
      screen.getByText("Historical obligations for an unmanaged business."),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Alpha Studio" }),
    ).not.toBeInTheDocument();
  });

  it("continues serving saved obligations when disconnected", async () => {
    renderPage({ enrolments: [{ ...enrolment, connected: false }] });
    expect(
      await screen.findByRole("heading", { name: "Alpha Studio" }),
    ).toBeVisible();
    expect(screen.getByText(/Saved returns remain available/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Refresh from HMRC" }),
    ).not.toBeInTheDocument();
  });

  it("supports all business types and a manual refresh", async () => {
    const property = {
      ...businessA,
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      businessId: "HMRC-P",
      businessType: "foreign-property",
      tradingName: null,
    };
    const fetchMock = renderPage({
      businesses: [businessA, property],
      groups: [
        {
          businessId: "HMRC-P",
          businessType: "foreign-property",
          obligations: [obligation],
        },
      ],
    });
    expect(
      await screen.findByRole("heading", { name: "Foreign property" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Refresh from HMRC" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith(`/enrolments/${enrolmentId}/refresh`),
        ),
      ).toBe(true),
    );
  });

  it("shows a useful empty state when there are no enrolments", async () => {
    renderPage({ enrolments: [] });
    expect(
      await screen.findByText("No MTD Income Tax enrolment is configured."),
    ).toBeVisible();
  });
});
