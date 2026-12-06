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
  entities = [
    { id: entityId, entityType: "individual", displayName: "Personal" },
  ],
  enrolments = [
    { id: enrolmentId, taxEntityId: entityId, displayName: "Personal" },
  ],
  obligations = [],
  businesses = [],
  obligationFailure,
}: {
  entities?: { id: string; entityType: string; displayName: string }[];
  enrolments?: { id: string; taxEntityId: string; displayName: string }[];
  obligations?: unknown;
  businesses?: unknown;
  obligationFailure?: Response;
} = {}) {
  const currentEntities = [...entities];
  const currentEnrolments = [...enrolments];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      if (path === "/api/tax-entities" && init?.method === "POST") {
        const entity = {
          id: entityId,
          entityType: "individual",
          displayName: "Personal",
        };
        currentEntities.push(entity);
        return jsonResponse(entity, 201);
      }
      if (path === "/api/tax-entities") {
        return jsonResponse(currentEntities);
      }
      if (path.includes("/enrolments") && init?.method === "POST") {
        const enrolment = {
          id: enrolmentId,
          taxEntityId: entityId,
          displayName: "Personal",
        };
        currentEnrolments.push(enrolment);
        return jsonResponse({ id: enrolmentId }, 201);
      }
      if (path === "/api/hmrc/enrolments") {
        return jsonResponse(currentEnrolments);
      }
      if (path.includes("/api/hmrc/obligations")) {
        if (obligationFailure) return obligationFailure;
        return obligations instanceof Response
          ? obligations
          : jsonResponse(obligations);
      }
      if (path.endsWith("/businesses/refresh")) {
        return jsonResponse(businesses);
      }
      if (path.includes("/businesses")) {
        return jsonResponse(businesses);
      }
      return jsonResponse([]);
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("MTD Income Tax onboarding and read-only view", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows loading state while the obligations request is pending", async () => {
    let resolveResponse!: (response: Response) => void;
    const fetchMock = mockPageFetch();
    fetchMock.mockImplementation(async (input) => {
      if (String(input).includes("/hmrc/obligations")) {
        return new Promise<Response>((resolve) => {
          resolveResponse = resolve;
        });
      }
      return jsonResponse(
        String(input).includes("/hmrc/enrolments")
          ? [
              {
                id: enrolmentId,
                taxEntityId: entityId,
                displayName: "Personal",
              },
            ]
          : [
              {
                id: entityId,
                entityType: "individual",
                displayName: "Personal",
              },
            ],
      );
    });

    renderPage();
    expect(
      screen.getByRole("status", { name: "Loading income tax data" }),
    ).toBeInTheDocument();

    await waitFor(() => expect(resolveResponse).toBeTypeOf("function"));
    resolveResponse(jsonResponse([]));
    expect(await screen.findByText("No outstanding obligations")).toBeVisible();
  });

  it("creates an individual tax entity and a complete enrolment", async () => {
    mockPageFetch({ entities: [], enrolments: [] });
    renderPage();

    fireEvent.change(await screen.findByLabelText("Tax entity name"), {
      target: { value: "Personal" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create tax entity" }));
    await screen.findByLabelText("National Insurance number");

    fireEvent.change(screen.getByLabelText("National Insurance number"), {
      target: { value: "AB123456C" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save enrolment" }));

    expect(
      await screen.findByRole("heading", {
        name: "Registered HMRC businesses",
      }),
    ).toBeInTheDocument();
  });

  it("requests obligations for the selected enrolment and displays grouped business periods", async () => {
    const fetchMock = mockPageFetch({
      businesses: [
        {
          id: "business-row",
          businessId: "XAIS12345678910",
          businessType: "self-employment",
          businessName: "Consulting",
        },
      ],
      obligations: [
        {
          businessId: "XAIS12345678910",
          businessType: "self-employment",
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

    expect((await screen.findAllByText("Consulting")).length).toBeGreaterThan(
      0,
    );
    expect(
      await screen.findByRole("cell", { name: "06/04/2026" }),
    ).toBeVisible();
    expect(screen.getByRole("cell", { name: "07/08/2026" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Refresh obligations" }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filter obligations"), {
      target: { value: "all" },
    });
    expect(
      await screen.findByText("Fulfilled", { selector: "span" }),
    ).toBeVisible();
    expect(screen.getByRole("cell", { name: "06/07/2026" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: /prepare submission/i }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Refresh businesses" }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith("/businesses/refresh"),
        ),
      ).toBe(true);
    });
    const obligationsRequest = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/hmrc/obligations"),
    );
    expect(obligationsRequest?.[0]).toContain(`enrolmentId=${enrolmentId}`);
  });

  it("offers HMRC authorisation when the backend reports no connection", async () => {
    mockPageFetch({
      obligationFailure: jsonResponse(
        {
          error: "hmrc_account_not_connected",
          message: "Connect your HMRC account",
        },
        409,
      ),
    });

    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "HMRC account not connected",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to HMRC" }),
    ).toBeInTheDocument();
  });

  it("renders a reauthorisation prompt for expired authorisation", async () => {
    mockPageFetch({
      obligationFailure: jsonResponse(
        {
          error: "hmrc_reauthorization_required",
          message: "HMRC authorisation has expired",
        },
        409,
      ),
    });

    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "HMRC authorisation expired",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continue to HMRC" }),
    ).toBeInTheDocument();
  });

  it("shows successful HMRC authorisation feedback", async () => {
    mockPageFetch();

    renderPage({ initialCallbackStatus: "connected" });

    expect(await screen.findByRole("status")).toHaveTextContent(
      /HMRC authorisation succeeded/i,
    );
  });
});
