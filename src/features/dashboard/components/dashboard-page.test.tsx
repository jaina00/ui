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
import userEvent from "@testing-library/user-event";
import { DashboardPage } from "./dashboard-page";

const { router } = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
}));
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
  managementConfigured: false,
  obligationSyncStatus: "pending",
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
  refreshFailure = false,
  refreshFailureCode = "hmrc_service_unavailable",
  refreshResponse,
  callbackStatus,
  resume,
}: {
  enrolments?: unknown[];
  businesses?: unknown[];
  obligations?: unknown[];
  putStatus?: string;
  refreshFailure?: boolean;
  refreshFailureCode?: string;
  refreshResponse?: Promise<Response>;
  callbackStatus?: "connected" | "failed";
  resume?: "discover" | "sync" | "manage";
} = {}) {
  const fetchMock = vi.fn(
    async (...args: [RequestInfo | URL, RequestInit?]) => {
      const url = String(args[0]);
      if (url === "/api/hmrc/enrolments") return json(enrolments);
      if (url.endsWith(`/enrolments/${enrolmentId}/businesses`))
        return json(businesses);
      if (url.includes(`/enrolments/${enrolmentId}/obligations`))
        return json(obligations);
      if (url.endsWith(`/enrolments/${enrolmentId}/managed-businesses`))
        return json({
          status: putStatus,
          ...(putStatus === "sync_failed"
            ? { error: "hmrc_request_failed" }
            : {}),
        });
      if (url.endsWith(`/enrolments/${enrolmentId}/refresh`)) {
        if (refreshResponse) return refreshResponse;
        return refreshFailure
          ? new Response(
              JSON.stringify({
                error: refreshFailureCode,
                message: "HMRC is temporarily unavailable",
              }),
              { status: 503, headers: { "Content-Type": "application/json" } },
            )
          : new Response(null, { status: 204 });
      }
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
      <DashboardPage
        initialCallbackStatus={callbackStatus}
        initialEnrolmentId={
          callbackStatus === "connected" ? enrolmentId : undefined
        }
        initialResume={resume}
      />
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe("Income Tax dashboard", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    router.replace.mockClear();
    router.push.mockClear();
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

  it("resumes an enrolment without a connection at the Connect to HMRC action", async () => {
    setup({ enrolments: [{ ...enrolment, connected: false }], businesses: [] });
    const connect = await screen.findByRole("button", {
      name: "Connect to HMRC",
    });
    expect(connect.closest("form")).toHaveAttribute(
      "action",
      "/api/hmrc/oauth/start",
    );
    expect(screen.queryByText(/No businesses found/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add Income Tax taxpayer" }),
    ).not.toBeInTheDocument();
  });

  it("shows the taxpayer header and removes generic summary cards", async () => {
    setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [{ ...businessA, managed: true }],
    });
    expect(
      await screen.findByRole("heading", { name: "MTD for Income Tax" }),
    ).toBeVisible();
    const taxpayerHeader = screen.getByRole("heading", { name: "Taxpayer" })
      .parentElement?.parentElement;
    expect(within(taxpayerHeader!).getByText("Personal")).toBeVisible();
    expect(
      within(taxpayerHeader!).getByRole("button", {
        name: "Income Tax actions",
      }),
    ).toBeVisible();
    expect(
      within(taxpayerHeader!).queryByText("Tax year"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Open obligations")).not.toBeInTheDocument();
    expect(
      screen.queryByText("HMRC connection: Connected"),
    ).not.toBeInTheDocument();
  });

  it("keeps saved managed businesses visible when reconnection is required", async () => {
    setup({
      enrolments: [
        { ...enrolment, connected: false, managementConfigured: true },
      ],
      businesses: [{ ...businessA, managed: true }],
    });
    expect(
      await screen.findByRole("heading", { name: "Alpha Studio" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Reconnect to HMRC" }),
    ).toBeVisible();
    expect(screen.getByText(/HMRC access needs to be renewed/)).toBeVisible();
  });

  it("does not preselect discovered businesses and sends individual UUIDs after review", async () => {
    const fetchMock = setup();
    expect(
      await screen.findByRole("heading", {
        name: "Manage businesses",
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Choose which businesses you want to manage through RealBalance.",
      ),
    ).toBeVisible();
    expect(screen.getByText("0 of 3 businesses selected")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Review selection" }),
    ).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Income Tax actions" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Tax year")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Taxpayer" }).parentElement
        ?.parentElement?.children,
    ).toHaveLength(1);
    const alpha = screen.getByRole("checkbox", { name: /Alpha Studio/ });
    const beta = screen.getByRole("checkbox", { name: /Beta Studio/ });
    expect(alpha).not.toBeChecked();
    expect(beta).not.toBeChecked();
    fireEvent.click(alpha.closest("label")!);
    expect(alpha).toBeChecked();
    fireEvent.click(beta);
    expect(screen.getByText("2 of 3 businesses selected")).toBeVisible();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith("/managed-businesses"),
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Review selection" }));
    expect(
      screen.getByRole("heading", { name: "Review your businesses" }),
    ).toBeVisible();
    expect(screen.queryByText("Tax year")).not.toBeInTheDocument();
    expect(screen.queryByText("HMRC-A")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "HMRC business ID for Alpha Studio" }),
    ).toBeVisible();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith("/managed-businesses"),
      ),
    ).toBe(false);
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

  it("orders selection and review cards using the dashboard presentation", async () => {
    const foreign = {
      ...property,
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      businessId: "HMRC-F",
      businessType: "foreign-property",
    };
    setup({ businesses: [businessB, foreign, businessA, property] });
    expect(
      await screen.findByRole("heading", { name: "Manage businesses" }),
    ).toBeVisible();
    expect(screen.queryByText("Tax year")).not.toBeInTheDocument();
    const names = () =>
      screen
        .getAllByRole("checkbox")
        .map((checkbox) => checkbox.closest("label")?.textContent);
    expect(names()).toEqual([
      "UK propertyNot managed",
      "Foreign propertyNot managed",
      "Alpha StudioSelf-employmentNot managed",
      "Beta StudioSelf-employmentNot managed",
    ]);
    expect(
      within(
        screen.getByRole("checkbox", { name: /UK property/ }).closest("label")!,
      ).getAllByText("UK property"),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("checkbox", { name: /Beta Studio/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /UK property/ }));
    fireEvent.click(screen.getByRole("button", { name: "Review selection" }));
    const review = screen.getByRole("heading", {
      name: "Review your businesses",
    }).parentElement;
    expect(
      within(review!)
        .getAllByRole("button", { name: /HMRC business ID for/ })
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual([
      "HMRC business ID for UK property",
      "HMRC business ID for Beta Studio",
    ]);
  });

  it("keeps persisted management labels while pending selections change", async () => {
    const user = userEvent.setup();
    setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [{ ...businessA, managed: true }, businessB],
    });
    fireEvent.click(
      await screen.findByRole("button", { name: "Income Tax actions" }),
    );
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Manage businesses" }),
    );
    expect(
      screen.queryByRole("button", { name: "Income Tax actions" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Tax year")).not.toBeInTheDocument();
    const alpha = screen.getByRole("checkbox", { name: /Alpha Studio/ });
    const beta = screen.getByRole("checkbox", { name: /Beta Studio/ });
    expect(screen.getByText("1 of 2 businesses selected")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Review selection" }),
    ).toBeDisabled();
    fireEvent.click(alpha.closest("label")!);
    expect(alpha).not.toBeChecked();
    expect(
      within(alpha.closest("label")!).getByText("Currently managed"),
    ).toBeVisible();
    expect(screen.getByText("0 of 2 businesses selected")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "HMRC business ID for Beta Studio" }),
    );
    expect(await screen.findByText("HMRC-B")).toBeVisible();
    expect(beta).not.toBeChecked();
    await user.click(
      screen.getByRole("button", { name: "Close business details" }),
    );
    fireEvent.click(alpha.closest("label")!);
    expect(alpha).toBeChecked();
    expect(
      screen.getByRole("button", { name: "Review selection" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Tax year")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Income Tax actions" }),
    ).toBeVisible();
  });

  it("keeps an older empty connection retryable after failed discovery", async () => {
    const fetchMock = setup({
      businesses: [],
      refreshFailure: true,
    });
    expect(await screen.findByText(/No businesses found/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Income Tax actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Sync with HMRC" }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).endsWith(`/enrolments/${enrolmentId}/refresh`),
        ),
      ).toBe(true),
    );
    expect(
      await screen.findByText("HMRC is temporarily unavailable"),
    ).toBeVisible();
    expect(screen.getByText(/No businesses found/)).toBeVisible();
  });

  it("distinguishes a successful empty discovery", async () => {
    setup({ businesses: [] });
    expect(await screen.findByText(/No businesses found/)).toBeVisible();
    expect(screen.queryByText("Tax year")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Income Tax actions" }));
    expect(
      screen.getAllByRole("menuitem").map((item) => item.textContent),
    ).toEqual(["Sync with HMRC"]);
  });

  it("shows the dedicated loading state after OAuth and then business selection", async () => {
    let finishRefresh!: (response: Response) => void;
    const refreshResponse = new Promise<Response>((resolve) => {
      finishRefresh = resolve;
    });
    setup({ callbackStatus: "connected", resume: "discover", refreshResponse });
    expect(await screen.findByText("We're getting things ready")).toBeVisible();
    expect(
      screen.getByText(/retrieving your registered businesses/),
    ).toBeVisible();
    expect(screen.queryByText(/No businesses found/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Manage businesses" }),
    ).not.toBeInTheDocument();
    finishRefresh(new Response(null, { status: 204 }));
    expect(
      await screen.findByRole("heading", {
        name: "Manage businesses",
      }),
    ).toBeVisible();
  });

  it("offers a discovery retry after a transient failure without restarting OAuth", async () => {
    const fetchMock = setup({
      callbackStatus: "connected",
      resume: "discover",
      businesses: [],
      refreshFailure: true,
    });
    expect(
      await screen.findByText("HMRC is temporarily unavailable"),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText(/No businesses found/)).not.toBeInTheDocument();
    expect(
      fetchMock.mock.calls.filter(([url]) =>
        String(url).endsWith("/oauth/start"),
      ),
    ).toHaveLength(0);
  });

  it("has exactly the two agreed dashboard menu options and does not sync on ordinary visits", async () => {
    const fetchMock = setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [{ ...businessA, managed: true }],
    });
    expect(
      await screen.findByRole("button", { name: "Income Tax actions" }),
    ).toBeVisible();
    expect(
      fetchMock.mock.calls.some(([url]) => String(url).endsWith("/refresh")),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Income Tax actions" }));
    expect(
      screen.getAllByRole("menuitem").map((item) => item.textContent),
    ).toEqual(["Sync with HMRC", "Manage businesses"]);
  });

  it("prompts reconnection after a rejected refresh and resumes dashboard sync", async () => {
    setup({
      enrolments: [
        {
          ...enrolment,
          managementConfigured: true,
          obligationSyncStatus: "succeeded",
        },
      ],
      businesses: [{ ...businessA, managed: true }],
      refreshFailure: true,
      refreshFailureCode: "hmrc_reauthorization_required",
    });
    expect(
      await screen.findByRole("heading", { name: "Alpha Studio" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Income Tax actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Sync with HMRC" }));
    const reconnect = await screen.findByRole("button", {
      name: "Reconnect to HMRC",
    });
    expect(reconnect).toBeVisible();
    expect(
      reconnect
        .closest("form")
        ?.querySelector<HTMLInputElement>('input[name="return_to"]')?.value,
    ).toContain("resume=sync");
    expect(screen.getByRole("heading", { name: "Alpha Studio" })).toBeVisible();
  });

  it("uses Connect when HMRC reports no connection", async () => {
    setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [{ ...businessA, managed: true }],
      refreshFailure: true,
      refreshFailureCode: "hmrc_account_not_connected",
    });
    fireEvent.click(
      await screen.findByRole("button", { name: "Income Tax actions" }),
    );
    fireEvent.click(screen.getByRole("menuitem", { name: "Sync with HMRC" }));
    expect(
      await screen.findByRole("button", { name: "Connect to HMRC" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Reconnect to HMRC" }),
    ).not.toBeInTheDocument();
  });

  it("keeps unmanaged obligations out of attention", async () => {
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
          obligations: [],
        },
        {
          businessId: "HMRC-B",
          businessType: "self-employment",
          obligations: [
            {
              status: "open",
              period_start: "2025-04-06",
              period_end: "2025-07-05",
              due_date: "2025-08-07",
              received_date: null,
            },
          ],
        },
      ],
    });
    expect(
      await screen.findByRole("heading", { name: "Managed businesses" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Attention required" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Beta Studio" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Set up" })).toBeVisible();
  });

  it("orders managed and other businesses by type and display name", async () => {
    const foreign = {
      ...property,
      id: "ffffffff-ffff-4fff-8fff-ffffffffffff",
      businessId: "HMRC-F",
      businessType: "foreign-property",
    };
    const managedBusinesses = [businessB, property, foreign, businessA].map(
      (business) => ({ ...business, managed: true }),
    );
    const otherBusinesses = [businessB, property, foreign, businessA].map(
      (business, index) => ({
        ...business,
        id: `00000000-0000-4000-8000-00000000000${index}`,
        businessId: `${business.businessId}-OTHER`,
      }),
    );
    setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [...otherBusinesses, ...managedBusinesses],
    });

    const expected = [
      "UK property",
      "Foreign property",
      "Alpha Studio",
      "Beta Studio",
    ];
    const managedHeading = await screen.findByRole("heading", {
      name: "Managed businesses",
    });
    const otherHeading = screen.getByRole("heading", {
      name: "Other HMRC businesses",
    });
    for (const heading of [managedHeading, otherHeading]) {
      const grid =
        heading === managedHeading
          ? heading.parentElement?.nextElementSibling
          : heading.nextElementSibling?.nextElementSibling;
      const cards = [...(grid?.querySelectorAll("article") ?? [])];
      expect(
        cards.map((card) => card.querySelector("h4")?.textContent),
      ).toEqual(expected);
    }
  });

  it("shows the HMRC ID on click and copies it", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [{ ...businessA, managed: true }],
    });
    const trigger = await screen.findByRole("button", {
      name: "HMRC business ID for Alpha Studio",
    });
    expect(screen.getByRole("link", { name: "View returns" })).toHaveAttribute(
      "href",
      expect.stringContaining("/hmrc/obligations?"),
    );
    expect(screen.queryByText("HMRC-A")).not.toBeInTheDocument();
    await user.click(trigger);
    expect(await screen.findByText("HMRC-A")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Copy ID" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("HMRC-A"));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeVisible();
  });

  it("shows overdue reporting and neutral missing quarters", async () => {
    setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [
        { ...businessA, managed: true },
        { ...businessB, managed: true },
      ],
      obligations: [
        {
          businessId: "HMRC-A",
          businessType: "self-employment",
          obligations: [
            {
              status: "open",
              period_start: "2019-04-06",
              period_end: "2020-01-05",
              due_date: "2020-02-07",
              received_date: null,
            },
            {
              status: "fulfilled",
              period_start: "2019-04-06",
              period_end: "2019-07-05",
              due_date: "2019-08-07",
              received_date: "2019-08-01",
            },
          ],
        },
      ],
    });
    expect(
      await screen.findByRole("heading", { name: "Attention required" }),
    ).toBeVisible();
    expect(screen.getByText("2019–20")).toBeVisible();
    expect(screen.getByText("1 overdue submission")).toBeVisible();
    expect(screen.getAllByText("Unknown").length).toBeGreaterThan(0);
    expect(screen.getAllByText("No upcoming deadline available")).toHaveLength(
      2,
    );
  });

  it("keeps attention across saved tax years when the selected year changes", async () => {
    setup({
      enrolments: [{ ...enrolment, managementConfigured: true }],
      businesses: [{ ...businessA, managed: true }],
      obligations: [
        {
          businessId: "HMRC-A",
          businessType: "self-employment",
          obligations: [
            {
              status: "open",
              period_start: "2024-04-06",
              period_end: "2024-07-05",
              due_date: "2024-08-07",
              received_date: null,
            },
            {
              status: "open",
              period_start: "2025-04-06",
              period_end: "2025-07-05",
              due_date: "2025-08-07",
              received_date: null,
            },
          ],
        },
      ],
    });
    const attention = await screen.findByRole("heading", {
      name: "Attention required",
    });
    expect(screen.getByText("2 overdue")).toBeVisible();
    const selector = screen.getByRole("combobox", { name: "Tax year" });
    fireEvent.change(selector, { target: { value: "2024-25" } });
    expect(attention).toBeVisible();
    expect(screen.getByText("2 overdue")).toBeVisible();
    expect(
      within(attention.parentElement!.parentElement!).getByText("2025–26"),
    ).toBeVisible();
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
    expect(
      await screen.findByText(/Could not synchronise returns/),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Income Tax actions" }));
    fireEvent.click(
      screen.getByRole("menuitem", { name: "Manage businesses" }),
    );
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
