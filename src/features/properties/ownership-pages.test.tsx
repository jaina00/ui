import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";
import {
  CreateOwnershipPage,
  OwnershipDetailPage,
  OwnershipPage,
} from "./ownership-pages";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => new URLSearchParams(),
}));

const workspace = {
  id: "workspace-a",
  name: "Test",
  role: "owner" as const,
  createdAt: "2026-01-01",
};
const owners = [
  {
    id: "owner-a",
    ownerType: "individual" as const,
    firstName: "Alice",
    middleNames: null,
    lastName: "Brown",
    companyName: null,
    propertyCount: 0,
  },
  {
    id: "owner-b",
    ownerType: "individual",
    firstName: "Bob",
    middleNames: null,
    lastName: "Jones",
    companyName: null,
    propertyCount: 0,
  },
];
function mount(
  page: React.ReactNode,
  role: "owner" | "full_access" | "restricted_access" = "owner",
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <WorkspaceSelectionContext.Provider value={{ ...workspace, role }}>
        {page}
      </WorkspaceSelectionContext.Provider>
    </QueryClientProvider>,
  );
  return client;
}
async function chooseOwner(
  actor: ReturnType<typeof userEvent.setup>,
  row: number,
  name: string,
) {
  await actor.click(screen.getByRole("button", { name: `Owner ${row}` }));
  await actor.click((await screen.findByText(name)).closest("button")!);
}

describe("ownership management", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    push.mockClear();
  });

  it("shows associated property dates and the shares actually assigned to older versions", async () => {
    const latestShares = [
      {
        propertyOwnerId: "owner-a",
        ownerDisplayName: "Alice Brown",
        ownerType: "individual",
        ownershipPercentage: "20.0000",
        incomeExpensePercentage: "20.0000",
      },
      {
        propertyOwnerId: "owner-b",
        ownerDisplayName: "Bob Jones",
        ownerType: "individual",
        ownershipPercentage: "80.0000",
        incomeExpensePercentage: "80.0000",
      },
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "structure-a",
          name: "Family split",
          versionId: "latest",
          versionNumber: 2,
          assignedPropertyCount: 2,
          shares: latestShares,
          associatedProperties: [
            {
              propertyId: "property-a",
              addressLine1: "1 High Street",
              addressLine2: null,
              townCity: "London",
              postcode: "SW1A 1AA",
              effectiveFrom: "2014-12-01",
              versionId: "earlier",
              shares: latestShares.map((share) => ({
                ...share,
                ownershipPercentage: "50.0000",
                incomeExpensePercentage: "50.0000",
              })),
            },
            {
              propertyId: "property-b",
              addressLine1: "2 High Street",
              addressLine2: null,
              townCity: "London",
              postcode: "SW1A 1AB",
              effectiveFrom: "2021-04-21",
              versionId: "latest",
              shares: latestShares,
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    mount(<OwnershipDetailPage id="structure-a" />);
    const section = (
      await screen.findByRole("heading", { name: "Associated properties" })
    ).closest("section")!;
    expect(
      within(section).getByRole("link", { name: /1 High Street/ }),
    ).toHaveAttribute("href", "/properties/property-a");
    expect(
      within(section).getByText("Effective from 1 December 2014"),
    ).toBeVisible();
    expect(
      within(section).getByText("Effective from 21 April 2021"),
    ).toBeVisible();
    expect(
      within(section).getByText("Shares applied to this property"),
    ).toBeVisible();
    expect(within(section).getAllByText("50%")).toHaveLength(4);
    expect(
      screen.getByRole("heading", { name: "Latest structure shares" }),
    ).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows an empty associated-properties state and blocks restricted members", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "structure-a",
          name: "Family",
          versionId: "latest",
          versionNumber: 1,
          assignedPropertyCount: 0,
          shares: [],
          associatedProperties: [],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    mount(<OwnershipDetailPage id="structure-a" />);
    expect(
      await screen.findByText("No properties currently assigned"),
    ).toBeVisible();
    cleanup();
    fetchMock.mockClear();
    mount(<OwnershipDetailPage id="structure-a" />, "restricted_access");
    expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows an error instead of crashing when associated properties are absent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            id: "structure-a",
            name: "Family",
            versionId: "latest",
            versionNumber: 1,
            assignedPropertyCount: 1,
            shares: [],
          }),
          { status: 200 },
        ),
      ),
    );
    mount(<OwnershipDetailPage id="structure-a" />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to load associated properties. Please try again.",
    );
    expect(screen.queryByText("No properties currently assigned")).toBeNull();
  });

  it("lists current structure shares and counts using the selected workspace", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: "structure-a",
            name: "Family",
            assignedPropertyCount: 2,
            shares: [
              {
                propertyOwnerId: "owner-a",
                ownerDisplayName: "Alice Brown",
                incomeExpensePercentage: "100",
                ownershipPercentage: null,
              },
            ],
          },
        ]),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    mount(<OwnershipPage />);
    expect(await screen.findByText("Family")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Family" })).toHaveClass(
      "font-semibold",
    );
    expect(screen.getByText("Alice Brown")).toBeVisible();
    expect(screen.getByText("100%")).toHaveClass("font-semibold");
    expect(screen.queryByTestId("income-expense-distribution")).toBeNull();
    expect(screen.queryByTestId("split-owner-dot")).toBeNull();
    expect(screen.getByText("2 properties assigned")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "View structure" }),
    ).toHaveAttribute("href", "/properties/ownership/structure-a");
    expect(
      new Headers(fetchMock.mock.calls[0][1].headers).get("X-Workspace-Id"),
    ).toBe("workspace-a");
  });

  it("uses income and expense splits with stable owner colours on structure cards", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              id: "structure-a",
              name: "Family",
              assignedPropertyCount: 1,
              shares: [
                {
                  propertyOwnerId: "owner-z",
                  ownerDisplayName: "Zoe",
                  incomeExpensePercentage: "30",
                  ownershipPercentage: "80",
                },
                {
                  propertyOwnerId: "owner-a",
                  ownerDisplayName: "Alice",
                  incomeExpensePercentage: "70",
                  ownershipPercentage: "20",
                },
              ],
            },
          ]),
          { status: 200 },
        ),
      ),
    );
    mount(<OwnershipPage />);
    const card = await screen.findByRole("article");
    expect(
      within(card)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual(["Alice70%", "Zoe30%"]);
    const dots = within(card).getAllByTestId("split-owner-dot");
    const segments = within(card).getAllByTestId("split-segment");
    expect(
      segments.map((segment) => (segment as HTMLElement).style.width),
    ).toEqual(["70%", "30%"]);
    expect(
      dots.map((dot) => (dot as HTMLElement).style.backgroundColor),
    ).toEqual(
      segments.map((segment) => (segment as HTMLElement).style.backgroundColor),
    );
    expect((segments[0] as HTMLElement).style.backgroundColor).toBe(
      "var(--ownership-split-indigo)",
    );
    expect((segments[1] as HTMLElement).style.backgroundColor).toBe(
      "var(--ownership-split-slate)",
    );
  });

  it("shows five colours for five owners and keeps six-owner cards plain", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify(
            [5, 6].map((count) => ({
              id: `structure-${count}`,
              name: `${count} owners`,
              assignedPropertyCount: 0,
              shares: Array.from({ length: count }, (_, index) => ({
                propertyOwnerId: `owner-${index}`,
                ownerDisplayName: `Owner ${index + 1}`,
                incomeExpensePercentage:
                  count === 5 ? "20" : index === 5 ? "50" : "10",
                ownershipPercentage: null,
              })),
            })),
          ),
          { status: 200 },
        ),
      ),
    );
    mount(<OwnershipPage />);
    await screen.findByText("5 owners");
    const cards = screen.getAllByRole("article");
    expect(within(cards[0]).getAllByTestId("split-segment")).toHaveLength(5);
    expect(
      (within(cards[0]).getAllByTestId("split-segment")[4] as HTMLElement).style
        .backgroundColor,
    ).toBe("var(--ownership-split-lavender)");
    expect(
      within(cards[1]).queryByTestId("income-expense-distribution"),
    ).toBeNull();
    expect(within(cards[1]).queryByTestId("split-owner-dot")).toBeNull();
  });

  it("blocks restricted members before requesting structures", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    mount(<OwnershipPage />, "restricted_access");
    expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renames an existing structure without creating a version", async () => {
    const existing = {
      id: "structure-a",
      name: "Family",
      versionId: "version-a",
      versionNumber: 1,
      assignedPropertyCount: 0,
      shares: [
        {
          propertyOwnerId: "owner-a",
          ownerDisplayName: "Alice Brown",
          ownerType: "individual" as const,
          ownershipPercentage: "100.0000",
          incomeExpensePercentage: "100.0000",
        },
      ],
    };
    const requests: Array<{ url: string; method: string; body?: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        requests.push({
          url,
          method: init?.method ?? "GET",
          body: init?.body as string | undefined,
        });
        if (init?.method === "PATCH")
          return new Response(
            JSON.stringify({ ...existing, name: "New family" }),
            { status: 200 },
          );
        if (url.endsWith("/owners"))
          return new Response(JSON.stringify(owners));
        return new Response(JSON.stringify({ properties: [], total: 0 }));
      }),
    );
    const onUpdated = vi.fn();
    mount(
      <CreateOwnershipPage inline existing={existing} onUpdated={onUpdated} />,
    );
    const save = screen.getByRole("button", { name: "Save ownership changes" });
    expect(save).toBeDisabled();
    const actor = userEvent.setup();
    const name = screen.getByRole("textbox", { name: "Structure name" });
    expect(name).toHaveValue("Family");
    await actor.clear(name);
    await actor.type(name, "New family");
    expect(save).toBeEnabled();
    await actor.click(save);
    await waitFor(() => expect(onUpdated).toHaveBeenCalledOnce());
    expect(requests.filter((request) => request.method !== "GET")).toEqual([
      {
        url: expect.stringContaining("/ownership-structures/structure-a"),
        method: "PATCH",
        body: JSON.stringify({ name: "New family" }),
      },
    ]);
  });

  it("allows full access members to load structures", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    mount(<OwnershipPage />, "full_access");
    expect(
      await screen.findByText("No ownership structures yet."),
    ).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("distinguishes an empty owner list from an empty search", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("[]", { status: 200 })),
    );
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.click(screen.getByRole("button", { name: "Owner 1" }));
    expect(await screen.findByText("No owners yet.")).toBeVisible();
    expect(screen.queryByText("No matching owners.")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Create new owner" }),
    ).toBeVisible();
  });

  it("defaults two owners to 50 each and submits the backend contract", async () => {
    const requests: { path: string; init: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string, init: RequestInit) => {
        requests.push({ path: String(path), init });
        if (String(path).endsWith("properties/owners"))
          return new Response(JSON.stringify(owners), { status: 200 });
        return new Response(JSON.stringify({ id: "structure-a" }), {
          status: 201,
        });
      }),
    );
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.type(
      screen.getByRole("textbox", { name: "Structure name" }),
      "Family",
    );
    await chooseOwner(actor, 1, "Alice Brown");
    await actor.click(
      screen.getByRole("button", { name: "Split with another owner" }),
    );
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 1",
      }),
    ).toHaveValue(50);
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 2",
      }),
    ).toHaveValue(50);
    await chooseOwner(actor, 2, "Bob Jones");
    await actor.click(
      screen.getByRole("button", { name: "Create ownership structure" }),
    );
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/properties/ownership/structure-a"),
    );
    const create = requests.find((request) => request.init.method === "POST")!;
    expect(new Headers(create.init.headers).get("X-Workspace-Id")).toBe(
      "workspace-a",
    );
    expect(JSON.parse(create.init.body as string)).toEqual({
      name: "Family",
      shares: [
        {
          ownerId: "owner-a",
          ownershipPercentage: null,
          incomeExpensePercentage: "50",
        },
        {
          ownerId: "owner-b",
          ownershipPercentage: null,
          incomeExpensePercentage: "50",
        },
      ],
    });
  });

  it("requires both percentage sets to total 100 when ownership is provided", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify(owners), { status: 200 }),
        ),
    );
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.type(
      screen.getByRole("textbox", { name: "Structure name" }),
      "Family",
    );
    await chooseOwner(actor, 1, "Alice Brown");
    await actor.type(
      screen.getByRole("spinbutton", { name: "Ownership percentage 1" }),
      "80",
    );
    expect(
      screen.getByText("Ownership total:").parentElement,
    ).toHaveTextContent("80%");
    expect(
      screen.getByRole("button", { name: "Create ownership structure" }),
    ).toBeDisabled();
    await actor.clear(
      screen.getByRole("spinbutton", { name: "Ownership percentage 1" }),
    );
    await actor.type(
      screen.getByRole("spinbutton", { name: "Ownership percentage 1" }),
      "100",
    );
    expect(
      screen.getByRole("button", { name: "Create ownership structure" }),
    ).toBeEnabled();
    await actor.click(
      screen.getByRole("button", { name: "Split with another owner" }),
    );
    expect(screen.getByRole("button", { name: "Owner 1" })).toHaveTextContent(
      "Alice Brown",
    );
    await actor.click(screen.getByRole("button", { name: "Owner 2" }));
    expect(
      within(screen.getByLabelText("Available owners")).queryByText(
        "Alice Brown",
      ),
    ).toBeNull();
    await actor.keyboard("{Escape}");
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 1",
      }),
    ).toHaveValue(50);
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 2",
      }),
    ).toHaveValue(50);
  });

  it("rejects more than four decimal places without rounding the form value", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(owners))),
    );
    mount(<CreateOwnershipPage />);
    const actor = userEvent.setup();
    await actor.type(
      screen.getByRole("textbox", { name: "Structure name" }),
      "Family",
    );
    await chooseOwner(actor, 1, "Alice Brown");
    const split = screen.getByRole("spinbutton", {
      name: "Income and expense percentage 1",
    });
    await actor.clear(split);
    await actor.type(split, "100.00000");
    await actor.tab();
    expect(split).toHaveValue(100);
    expect(
      screen.getByRole("button", { name: "Create ownership structure" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Enter a valid income and expense percentage."),
    ).toBeVisible();
    await actor.clear(split);
    await actor.type(split, "100.0000");
    expect(
      screen.getByRole("button", { name: "Create ownership structure" }),
    ).toBeEnabled();
  });

  it("creates an owner in the modal and keeps the structure draft", async () => {
    const requests: { path: string; init: RequestInit }[] = [];
    let created = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string, init: RequestInit) => {
        requests.push({ path: String(path), init });
        if (init.method === "POST") {
          created = true;
          return new Response(
            JSON.stringify({
              ...owners[0],
              id: "owner-new",
              firstName: "New",
              lastName: "Owner",
            }),
            { status: 201 },
          );
        }
        return new Response(
          JSON.stringify(
            created
              ? [
                  ...owners,
                  {
                    ...owners[0],
                    id: "owner-new",
                    firstName: "New",
                    lastName: "Owner",
                  },
                ]
              : owners,
          ),
          { status: 200 },
        );
      }),
    );
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.type(
      screen.getByRole("textbox", { name: "Structure name" }),
      "My structure",
    );
    await actor.click(
      screen.getByRole("button", {
        name: "Owner not listed? Create new owner",
      }),
    );
    await actor.type(
      screen.getByRole("textbox", { name: "First name" }),
      "New",
    );
    await actor.type(
      screen.getByRole("textbox", { name: "Last name" }),
      "Owner",
    );
    await actor.type(
      screen.getByRole("textbox", { name: "Email address" }),
      "new.owner@example.test",
    );
    await actor.click(screen.getByRole("button", { name: "Create owner" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("textbox", { name: "Structure name" })).toHaveValue(
      "My structure",
    );
    expect(screen.getByRole("button", { name: "Owner 1" })).toHaveTextContent(
      "New Owner",
    );
    expect(
      requests.filter((request) => request.init.method === "POST"),
    ).toHaveLength(1);
    expect(
      JSON.parse(
        String(
          requests.find((request) => request.init.method === "POST")?.init.body,
        ),
      ),
    ).toMatchObject({
      mtdReportingEnabled: true,
      taxInvitationEmail: "new.owner@example.test",
    });
  });

  it("keeps Create new owner available after an empty search and selects it in that row", async () => {
    let created = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_path: string, init: RequestInit) => {
        if (init.method === "POST") {
          created = true;
          return new Response(
            JSON.stringify({
              ...owners[0],
              id: "owner-new",
              firstName: "New",
              lastName: "Owner",
            }),
            { status: 201 },
          );
        }
        return new Response(
          JSON.stringify(
            created
              ? [
                  ...owners,
                  {
                    ...owners[0],
                    id: "owner-new",
                    firstName: "New",
                    lastName: "Owner",
                  },
                ]
              : owners,
          ),
          { status: 200 },
        );
      }),
    );
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.type(
      screen.getByRole("textbox", { name: "Structure name" }),
      "Family",
    );
    await chooseOwner(actor, 1, "Alice Brown");
    await actor.click(
      screen.getByRole("button", { name: "Split with another owner" }),
    );
    await actor.click(screen.getByRole("button", { name: "Owner 2" }));
    const search = screen.getByRole("textbox", {
      name: "Search owners for row 2",
    });
    await actor.type(search, "no match");
    expect(screen.getByText("No matching owners.")).toBeVisible();
    expect(
      within(screen.getByLabelText("Available owners")).queryByText(
        "Alice Brown",
      ),
    ).toBeNull();
    await actor.click(screen.getByRole("button", { name: "Create new owner" }));
    await actor.type(
      screen.getByRole("textbox", { name: "First name" }),
      "New",
    );
    await actor.type(
      screen.getByRole("textbox", { name: "Last name" }),
      "Owner",
    );
    await actor.click(screen.getByRole("radio", { name: "No" }));
    await actor.click(screen.getByRole("button", { name: "Create owner" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Owner 2" })).toHaveTextContent(
        "New Owner",
      ),
    );
    expect(screen.getByRole("button", { name: "Owner 1" })).toHaveTextContent(
      "Alice Brown",
    );
    expect(screen.getByRole("textbox", { name: "Structure name" })).toHaveValue(
      "Family",
    );
  });

  it("appends a new row from the standalone owner link without changing selected owners", async () => {
    let created = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_path: string, init: RequestInit) => {
        if (init.method === "POST") {
          created = true;
          return new Response(
            JSON.stringify({
              ...owners[0],
              id: "owner-new",
              firstName: "New",
              lastName: "Owner",
            }),
            { status: 201 },
          );
        }
        return new Response(
          JSON.stringify(
            created
              ? [
                  ...owners,
                  {
                    ...owners[0],
                    id: "owner-new",
                    firstName: "New",
                    lastName: "Owner",
                  },
                ]
              : owners,
          ),
          { status: 200 },
        );
      }),
    );
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.type(
      screen.getByRole("textbox", { name: "Structure name" }),
      "Family",
    );
    await chooseOwner(actor, 1, "Alice Brown");
    await actor.click(
      screen.getByRole("button", {
        name: "Owner not listed? Create new owner",
      }),
    );
    await actor.type(
      screen.getByRole("textbox", { name: "First name" }),
      "New",
    );
    await actor.type(
      screen.getByRole("textbox", { name: "Last name" }),
      "Owner",
    );
    await actor.click(screen.getByRole("radio", { name: "No" }));
    await actor.click(screen.getByRole("button", { name: "Create owner" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Owner 2" })).toHaveTextContent(
        "New Owner",
      ),
    );
    expect(screen.getByRole("button", { name: "Owner 1" })).toHaveTextContent(
      "Alice Brown",
    );
    expect(screen.getByRole("textbox", { name: "Structure name" })).toHaveValue(
      "Family",
    );
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 1",
      }),
    ).toHaveValue(50);
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 2",
      }),
    ).toHaveValue(50);
  });

  it("shows individual owner field errors after blur and disables invalid submission", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(owners), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.click(
      screen.getByRole("button", {
        name: "Owner not listed? Create new owner",
      }),
    );
    const dialog = screen.getByRole("dialog");
    const firstName = within(dialog).getByRole("textbox", {
      name: "First name",
    });
    const lastName = within(dialog).getByRole("textbox", { name: "Last name" });
    expect(within(dialog).queryByRole("alert")).toBeNull();
    expect(firstName).toBeRequired();
    expect(lastName).toBeRequired();
    expect(
      within(dialog).getByRole("combobox", { name: "Owner type" }),
    ).toBeRequired();
    expect(
      within(dialog).getByRole("button", { name: "Create owner" }),
    ).toBeDisabled();
    await actor.click(firstName);
    await actor.tab();
    await actor.click(lastName);
    await actor.tab();
    expect(within(dialog).getByText("Enter a first name.")).toBeVisible();
    expect(within(dialog).getByText("Enter a last name.")).toBeVisible();
    expect(firstName).toHaveAttribute("aria-invalid", "true");
    expect(lastName).toHaveAttribute("aria-invalid", "true");
    await actor.type(firstName, "   ");
    expect(within(dialog).getByText("Enter a first name.")).toBeVisible();
    await actor.type(firstName, "Alice");
    expect(within(dialog).queryByText("Enter a first name.")).toBeNull();
    expect(within(dialog).getByText("Enter a last name.")).toBeVisible();
    expect(firstName).toHaveValue("   Alice");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("validates company name when the company owner form is submitted", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(owners), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    await actor.click(
      screen.getByRole("button", {
        name: "Owner not listed? Create new owner",
      }),
    );
    const dialog = screen.getByRole("dialog");
    await actor.selectOptions(
      within(dialog).getByRole("combobox", { name: "Owner type" }),
      "company",
    );
    expect(within(dialog).queryByRole("radio", { name: "Yes" })).toBeNull();
    expect(
      within(dialog).getByText(
        /Limited companies are not subject to Making Tax Digital for Income Tax/,
      ),
    ).toBeVisible();
    const companyName = within(dialog).getByRole("textbox", {
      name: "Company name",
    });
    expect(companyName).toBeRequired();
    expect(
      within(dialog).getByRole("button", { name: "Create owner" }),
    ).toBeDisabled();
    await actor.click(companyName);
    await actor.tab();
    expect(within(dialog).getByText("Enter a company name.")).toBeVisible();
    expect(companyName).toHaveAttribute("aria-invalid", "true");
    await actor.type(companyName, "   ");
    expect(within(dialog).getByText("Enter a company name.")).toBeVisible();
    await actor.type(companyName, "Example Ltd");
    expect(within(dialog).queryByText("Enter a company name.")).toBeNull();
    expect(
      within(dialog).getByRole("button", { name: "Create owner" }),
    ).toBeEnabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows required fields and keeps guidance optional and read-only", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify(owners), { status: 200 }),
        ),
    );
    const actor = userEvent.setup();
    mount(<CreateOwnershipPage />);
    expect(screen.getByRole("textbox", { name: "Structure name" })).toHaveValue(
      "",
    );
    expect(
      screen.getByPlaceholderText("e.g. Husband 80% – Wife 20%"),
    ).toBeVisible();
    expect(screen.queryByText("Structure details")).toBeNull();
    expect(screen.getByText("Owners and income & expense split")).toBeVisible();
    expect(
      screen.getByText(
        "Select owners and specify how rental income and expenses are shared between them.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText("Income and expense percentages must total 100%."),
    ).toBeVisible();
    expect(
      screen
        .getAllByText("Owner", { selector: "span" })
        .some((label) => label.textContent?.includes("*")),
    ).toBe(true);
    expect(
      screen.getByRole("textbox", { name: "Structure name" }),
    ).toBeRequired();
    expect(screen.getByRole("button", { name: "Owner 1" })).toHaveAttribute(
      "aria-required",
      "true",
    );
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 1",
      }),
    ).toBeRequired();
    expect(screen.getByText("Not provided")).toBeVisible();
    expect(screen.getByText("100%")).toHaveClass("text-success-foreground");
    expect(
      screen.queryByText("Illustrative example: Husband and wife"),
    ).toBeNull();
    expect(
      screen.queryByText(
        /RealBalance uses the income and expense split percentages/,
      ),
    ).toBeNull();
    const form17 = screen.getByRole("link", {
      name: "HMRC's Form 17 guidance",
    });
    expect(form17).toHaveAttribute("target", "_blank");
    const guidance = screen.getByRole("button", {
      name: "Understanding ownership and income splits",
    });
    expect(guidance).toHaveAttribute("aria-expanded", "false");
    await actor.click(guidance);
    expect(guidance).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText(
        /RealBalance uses the income and expense split percentages/,
      ),
    ).toBeVisible();
    expect(
      screen.getByText("Illustrative example: Husband and wife"),
    ).toBeVisible();
    const disclaimer = screen.getByText(
      /This example is for illustrative purposes only/,
    );
    expect(disclaimer).toBeVisible();
    expect(disclaimer).toHaveClass("text-app-secondary", "text-xs");
    expect(
      screen
        .getAllByRole("columnheader")
        .every((heading) => heading.classList.contains("font-semibold")),
    ).toBe(true);
    expect(
      screen.queryByRole("img", { name: /Husband 80%, Wife 20%/ }),
    ).toBeNull();
    expect(screen.getByText("£800")).toBeVisible();
    expect(
      screen.getByRole("spinbutton", {
        name: "Income and expense percentage 1",
      }),
    ).toHaveValue(100);
    await actor.click(guidance);
    expect(
      screen.queryByText("Illustrative example: Husband and wife"),
    ).toBeNull();
    expect(
      screen.queryByText(/This example is for illustrative purposes only/),
    ).toBeNull();
    expect(form17).toBeVisible();
  });
});
