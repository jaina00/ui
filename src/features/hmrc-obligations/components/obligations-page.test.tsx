import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ObligationsPage } from "./obligations-page";

const entityId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const enrolmentId = "11111111-1111-4111-8111-111111111111";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage(props: ComponentProps<typeof ObligationsPage> = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ObligationsPage {...props} />
    </QueryClientProvider>,
  );
}

function mockPageFetch({
  enrolments = [
    {
      id: enrolmentId,
      taxEntityId: entityId,
      displayName: "Personal",
      serviceType: "mtd_income_tax",
      configuredBusinessTypes: ["uk-property"],
      connected: true,
    },
  ],
  obligations = [],
  businesses = [],
  refreshFailure,
}: {
  enrolments?: {
    id: string;
    taxEntityId: string;
    displayName: string;
    serviceType: string;
    configuredBusinessTypes: string[];
    connected?: boolean;
  }[];
  obligations?: unknown;
  businesses?: unknown;
  refreshFailure?: Response;
} = {}) {
  const currentEnrolments = [...enrolments];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input);
    if (path === "/api/hmrc/enrolments") {
      return jsonResponse(currentEnrolments);
    }
    if (path.endsWith(`/enrolments/${enrolmentId}/refresh`)) {
      return refreshFailure ?? new Response(null, { status: 204 });
    }
    if (path.includes(`/api/hmrc/enrolments/${enrolmentId}/obligations`)) {
      return obligations instanceof Response
        ? obligations
        : jsonResponse(obligations);
    }
    if (path.includes("/businesses")) {
      return jsonResponse(businesses);
    }
    return jsonResponse([]);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("MTD Income Tax onboarding and read-only view", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows a loading state while locally saved reporting deadlines load", async () => {
    let resolveResponse!: (response: Response) => void;
    const enrolments = [
      {
        id: enrolmentId,
        taxEntityId: entityId,
        displayName: "Personal",
        serviceType: "mtd_income_tax",
        configuredBusinessTypes: ["uk-property"],
      },
    ];
    const fetchMock = mockPageFetch({ enrolments });
    fetchMock.mockImplementation(async (input) => {
      if (
        String(input).includes(`/hmrc/enrolments/${enrolmentId}/obligations`)
      ) {
        return new Promise<Response>((resolve) => {
          resolveResponse = resolve;
        });
      }
      return jsonResponse(
        String(input).includes("/hmrc/enrolments") ? enrolments : [],
      );
    });

    renderPage();
    expect(
      screen.getByRole("status", { name: "Loading income tax data" }),
    ).toBeInTheDocument();

    await waitFor(() => expect(resolveResponse).toBeTypeOf("function"));
    resolveResponse(jsonResponse([]));
    expect(await screen.findByText("No updates due")).toBeVisible();
  });

  it("directs users without an MTD Income Tax enrolment to service onboarding", async () => {
    mockPageFetch({ enrolments: [] });
    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "No MTD for Landlords service is configured",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Go to tax services" }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      screen.queryByLabelText("National Insurance number"),
    ).not.toBeInTheDocument();
  });

  it("directs users with only unsupported enrolments to service onboarding", async () => {
    mockPageFetch({
      enrolments: [
        {
          id: enrolmentId,
          taxEntityId: entityId,
          displayName: "Personal",
          serviceType: "mtd_vat",
          configuredBusinessTypes: [],
        },
      ],
    });
    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "No MTD for Landlords service is configured",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Go to tax services" }),
    ).toHaveAttribute("href", "/dashboard");
  });

  it("requests obligations for the selected enrolment and displays grouped business periods", async () => {
    const fetchMock = mockPageFetch({
      businesses: [
        {
          id: "business-row",
          businessId: "XAIS12345678910",
          businessType: "uk-property",
          businessName: "Rental property",
          tradingName: "Rental property",
        },
      ],
      obligations: [
        {
          businessId: "XAIS12345678910",
          businessType: "uk-property",
          obligations: [
            {
              period_start: "2026-04-06",
              period_end: "2026-07-05",
              due_date: "2026-08-07",
              status: "open",
              received_date: null,
            },
            {
              period_start: "2026-07-06",
              period_end: "2026-10-05",
              due_date: "2026-11-07",
              status: "fulfilled",
              received_date: "2026-11-01",
            },
          ],
        },
      ],
    });

    renderPage();

    expect((await screen.findAllByText("UK Property")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Rental property")).not.toBeInTheDocument();
    expect(
      await screen.findByRole("cell", { name: "06/04/2026" }),
    ).toBeVisible();
    expect(screen.getByRole("cell", { name: "07/08/2026" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Refresh from HMRC" }),
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith(`/enrolments/${enrolmentId}/refresh`),
      ),
    ).toBe(false);
    fireEvent.change(screen.getByLabelText("Filter reporting deadlines"), {
      target: { value: "all" },
    });
    expect(
      await screen.findByText("Submitted", { selector: "span" }),
    ).toBeVisible();
    expect(screen.getByRole("cell", { name: "06/07/2026" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /prepare submission/i }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh from HMRC" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith(`/enrolments/${enrolmentId}/refresh`),
        ),
      ).toBe(true);
    });
    const obligationsRequest = fetchMock.mock.calls.find(([url]) =>
      String(url).includes(`/hmrc/enrolments/${enrolmentId}/obligations`),
    );
    expect(obligationsRequest?.[0]).toContain(
      `/enrolments/${enrolmentId}/obligations?`,
    );
    expect(obligationsRequest?.[0]).not.toContain("enrolmentId=");
    expect(obligationsRequest?.[0]).toContain("fromDate=");
    expect(obligationsRequest?.[0]).toContain("toDate=");
    expect(obligationsRequest?.[0]).toContain("typeOfBusiness=uk-property");
  });

  it("shows saved reporting deadlines without a connection and offers authorisation", async () => {
    mockPageFetch({
      enrolments: [
        {
          id: enrolmentId,
          taxEntityId: entityId,
          displayName: "Personal",
          serviceType: "mtd_income_tax",
          configuredBusinessTypes: ["uk-property"],
          connected: false,
        },
      ],
      obligations: [
        {
          businessId: "XAIS12345678910",
          businessType: "uk-property",
          obligations: [
            {
              period_start: "2026-04-06",
              period_end: "2026-07-05",
              due_date: "2026-08-07",
              status: "open",
              received_date: null,
            },
          ],
        },
      ],
    });

    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "HMRC account not connected",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Connect to HMRC" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "07/08/2026" })).toBeVisible();
  });

  it("disables refresh while a request is in progress", async () => {
    let resolveRefresh!: (response: Response) => void;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input);
      if (path === "/api/hmrc/enrolments") {
        return jsonResponse([
          {
            id: enrolmentId,
            taxEntityId: entityId,
            displayName: "Personal",
            serviceType: "mtd_income_tax",
            configuredBusinessTypes: ["uk-property"],
            connected: true,
          },
        ]);
      }
      if (path.endsWith(`/enrolments/${enrolmentId}/refresh`)) {
        return new Promise<Response>((resolve) => {
          resolveRefresh = resolve;
        });
      }
      if (path.includes("/obligations")) return jsonResponse([]);
      return jsonResponse([]);
    });
    vi.stubGlobal("fetch", fetchMock);
    renderPage();

    const refresh = await screen.findByRole("button", {
      name: "Refresh from HMRC",
    });
    fireEvent.click(refresh);
    await waitFor(() => expect(resolveRefresh).toBeTypeOf("function"));
    expect(refresh).toBeDisabled();
    resolveRefresh(new Response(null, { status: 204 }));
    await waitFor(() => expect(refresh).toBeEnabled());
  });

  it("allows retrying a failed HMRC refresh through reauthorisation", async () => {
    mockPageFetch({
      enrolments: [
        {
          id: enrolmentId,
          taxEntityId: entityId,
          displayName: "Personal",
          serviceType: "mtd_income_tax",
          configuredBusinessTypes: ["uk-property"],
          connected: true,
        },
      ],
      obligations: [
        {
          businessId: "XAIS12345678910",
          businessType: "uk-property",
          obligations: [
            {
              period_start: "2026-04-06",
              period_end: "2026-07-05",
              due_date: "2026-08-07",
              status: "open",
              received_date: null,
            },
          ],
        },
      ],
      refreshFailure: jsonResponse(
        {
          error: "hmrc_reauthorization_required",
          message: "HMRC authorisation has expired",
        },
        409,
      ),
    });

    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: "Refresh from HMRC" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "HMRC authorisation expired",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to HMRC" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "07/08/2026" })).toBeVisible();
  });
});
