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

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ObligationsPage />
    </QueryClientProvider>,
  );
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const enrolmentId = "11111111-1111-4111-8111-111111111111";

function mockPageFetch(...obligationResponses: Response[]) {
  let obligationRequest = 0;
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    if (String(input).includes("/hmrc/enrolments")) {
      return Promise.resolve(
        jsonResponse([
          {
            id: enrolmentId,
            displayName: "Personal",
          },
        ]),
      );
    }

    const response =
      obligationResponses[
        Math.min(obligationRequest++, obligationResponses.length - 1)
      ];
    return Promise.resolve(response);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("Property obligations page states", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows loading skeletons while the API request is pending", async () => {
    let resolveResponse!: (response: Response) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        if (String(input).includes("/hmrc/enrolments")) {
          return Promise.resolve(
            jsonResponse([
              { id: enrolmentId, displayName: "Personal" },
            ]),
          );
        }
        return new Promise<Response>((resolve) => {
          resolveResponse = resolve;
        });
      }),
    );

    renderPage();
    expect(
      screen.getByRole("status", { name: "Loading property obligations" }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(resolveResponse).toBeTypeOf("function");
    });
    resolveResponse(jsonResponse([]));
    await screen.findByText("No outstanding obligations");
  });

  it("shows the empty outstanding state after a successful response", async () => {
    mockPageFetch(jsonResponse([]));

    renderPage();

    expect(
      await screen.findByText("No outstanding obligations"),
    ).toBeInTheDocument();
  });

  it("requests obligations for the selected HMRC enrolment", async () => {
    const fetchMock = mockPageFetch(jsonResponse([]));

    renderPage();
    await screen.findByText("No outstanding obligations");

    const obligationsRequest = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/hmrc/obligations"),
    );
    expect(obligationsRequest?.[0]).toContain(`enrolmentId=${enrolmentId}`);
  });

  it("shows enrolments without connection status annotations", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(
          jsonResponse(
            String(input).includes("/hmrc/enrolments")
              ? [
                  {
                    id: enrolmentId,
                    displayName: "Personal",
                  },
                  {
                    id: "22222222-2222-4222-8222-222222222222",
                    displayName: "Joint",
                  },
                ]
              : [],
          ),
        ),
      ),
    );

    renderPage();

    expect(
      await screen.findByRole("option", {
        name: "Personal",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Joint" })).toBeInTheDocument();
  });

  it("renders retrieved obligations with UK dates and a disabled submission action", async () => {
    mockPageFetch(
      jsonResponse([
        {
          period_start: "2026-04-06",
          period_end: "2026-07-05",
          due_date: "2026-08-07",
          status: "open",
          received_date: null,
        },
      ]),
    );

    renderPage();

    expect(
      await screen.findByRole("cell", { name: "06/04/2026" }),
    ).toBeVisible();
    expect(screen.getByRole("cell", { name: "07/08/2026" })).toBeVisible();
    expect(
      screen.getByRole("button", {
        name: "Prepare submission for period ending 05/07/2026 (not available yet)",
      }),
    ).toBeDisabled();
  });

  it("shows a disconnected HMRC state only for the backend connection error", async () => {
    mockPageFetch(
      jsonResponse(
        {
          error: "hmrc_account_not_connected",
          message: "Connect your HMRC account",
        },
        409,
      ),
    );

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

  it("renders API errors while the app shell redirects invalid sessions", async () => {
    mockPageFetch(
      jsonResponse(
        {
          error: "session_expired",
          message: "Your application session has expired",
        },
        401,
      ),
    );

    renderPage();

    expect(
      await screen.findByText("Couldn't load obligations"),
    ).toBeInTheDocument();
  });

  it("offers a retry after a backend failure", async () => {
    const fetchMock = mockPageFetch(
      jsonResponse(
        {
          error: "hmrc_unavailable",
          message: "HMRC is temporarily unavailable",
        },
        503,
      ),
      jsonResponse([]),
    );

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(
        screen.getByText("No outstanding obligations"),
      ).toBeInTheDocument();
    });
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).includes("/hmrc/obligations"),
      ),
    ).toHaveLength(2);
  });
});
