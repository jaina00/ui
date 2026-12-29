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
import { OwnerDetailPage, OwnerFormPage, OwnersPage } from "./owners-pages";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));

describe("owners list", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("searches and sorts fetched owners without more API requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            id: "1",
            ownerType: "individual",
            firstName: "Alice",
            middleNames: null,
            lastName: "Brown",
            companyName: null,
            propertyCount: 1,
          },
          {
            id: "2",
            ownerType: "company",
            firstName: null,
            middleNames: null,
            lastName: null,
            companyName: "Zenith Ltd",
            propertyCount: 2,
          },
        ]),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const actor = userEvent.setup();
    render(
      <QueryClientProvider client={client}>
        <WorkspaceSelectionContext.Provider
          value={{
            id: "workspace-a",
            name: "Test",
            createdAt: "2026-01-01",
            role: "owner",
          }}
        >
          <OwnersPage />
        </WorkspaceSelectionContext.Provider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Alice Brown")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await actor.type(
      screen.getByRole("textbox", { name: "Search owners" }),
      "zenith",
    );
    expect(screen.queryByText("Alice Brown")).toBeNull();
    expect(screen.getByText("Zenith Ltd")).toBeVisible();
    await actor.clear(screen.getByRole("textbox", { name: "Search owners" }));
    await actor.click(screen.getByRole("button", { name: /name/i }));
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Zenith Ltd");
    expect(rows[2]).toHaveTextContent("Alice Brown");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shows required name errors after blur and disables invalid saving", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const actor = userEvent.setup();
    render(
      <QueryClientProvider client={client}>
        <WorkspaceSelectionContext.Provider
          value={{
            id: "workspace-a",
            name: "Test",
            createdAt: "2026-01-01",
            role: "owner",
          }}
        >
          <OwnerFormPage />
        </WorkspaceSelectionContext.Provider>
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Save owner" })).toBeDisabled();
    const firstName = screen.getByRole("textbox", { name: "First name" });
    const lastName = screen.getByRole("textbox", { name: "Last name" });
    await actor.click(firstName);
    await actor.tab();
    await actor.click(lastName);
    await actor.tab();
    expect(screen.getByText("Enter a first name.")).toBeVisible();
    expect(screen.getByText("Enter a last name.")).toBeVisible();
    await actor.type(firstName, "Alex");
    expect(screen.queryByText("Enter a first name.")).toBeNull();
    expect(screen.getByText("Enter a last name.")).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a valid email for an unlinked individual who opts into MTD", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const client = new QueryClient();
    const actor = userEvent.setup();
    render(
      <QueryClientProvider client={client}>
        <WorkspaceSelectionContext.Provider
          value={{
            id: "workspace-a",
            name: "Test",
            createdAt: "2026-01-01",
            role: "owner",
          }}
        >
          <OwnerFormPage />
        </WorkspaceSelectionContext.Provider>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("radio", { name: "Yes" })).toBeChecked();
    expect(
      screen.getByText("Will this owner use RealBalance for MTD reporting?"),
    ).toBeVisible();
    await actor.type(
      screen.getByRole("textbox", { name: "First name" }),
      "Alex",
    );
    await actor.type(
      screen.getByRole("textbox", { name: "Last name" }),
      "Smith",
    );
    const save = screen.getByRole("button", { name: "Save owner" });
    expect(save).toBeDisabled();
    const email = screen.getByRole("textbox", { name: "Email address" });
    await actor.type(email, "invalid");
    await actor.tab();
    expect(screen.getByText("Enter a valid email address.")).toBeVisible();
    await actor.clear(email);
    await actor.type(email, "alex@example.test");
    expect(screen.queryByText("Enter a valid email address.")).toBeNull();
    expect(save).toBeEnabled();
    await actor.click(screen.getByRole("radio", { name: "No" }));
    expect(screen.queryByRole("textbox", { name: "Email address" })).toBeNull();
    expect(
      screen.getByText(/use other MTD software or their accountant/i),
    ).toBeVisible();
    expect(save).toBeEnabled();
  });

  it("shows a pending MTD invitation as unsent on owner details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            owner: {
              id: "owner-1",
              ownerType: "individual",
              firstName: "Jamie",
              middleNames: null,
              lastName: "Smith",
              companyName: null,
              mtdReportingEnabled: true,
              accountLinked: false,
              taxInvitationEmail: "jamie@example.test",
            },
            properties: [],
          }),
          { status: 200 },
        ),
      ),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <WorkspaceSelectionContext.Provider
          value={{
            id: "workspace-a",
            name: "Test",
            createdAt: "2026-01-01",
            role: "owner",
          }}
        >
          <OwnerDetailPage id="owner-1" />
        </WorkspaceSelectionContext.Provider>
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText(/Invitation pending for jamie@example.test/),
    ).toHaveTextContent("Invitation email has not yet been sent.");
    expect(screen.getByText(/Preference: Use RealBalance/)).toBeVisible();
  });

  it("saves a pending MTD invitation from owner details using the owner update API", async () => {
    const owner = {
      id: "owner-1",
      ownerType: "individual",
      firstName: "Jamie",
      middleNames: null,
      lastName: "Smith",
      companyName: null,
      mtdReportingEnabled: false,
      accountLinked: false,
      taxInvitationEmail: null,
    };
    const writes: { path: string; init: RequestInit }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (path: string, init: RequestInit) => {
        if (init?.method === "PUT") {
          writes.push({ path, init });
          return new Response(
            JSON.stringify({
              ...owner,
              mtdReportingEnabled: true,
              taxInvitationEmail: "jamie@example.test",
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ owner, properties: [] }), {
          status: 200,
        });
      }),
    );
    const actor = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <WorkspaceSelectionContext.Provider
          value={{
            id: "workspace-a",
            name: "Test",
            createdAt: "2026-01-01",
            role: "owner",
          }}
        >
          <OwnerDetailPage id="owner-1" />
        </WorkspaceSelectionContext.Provider>
      </QueryClientProvider>,
    );
    await actor.click(
      await screen.findByRole("button", { name: "Invite for MTD reporting" }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Invite for MTD reporting",
    });
    const email = within(dialog).getByRole("textbox", {
      name: "Email address",
    });
    const save = within(dialog).getByRole("button", {
      name: "Save invitation",
    });
    expect(email).toBeRequired();
    expect(save).toBeDisabled();
    expect(
      within(dialog).getByText(/No invitation email will be sent yet/),
    ).toBeVisible();
    await actor.type(email, "invalid");
    await actor.tab();
    expect(
      within(dialog).getByText("Enter a valid email address."),
    ).toBeVisible();
    await actor.clear(email);
    await actor.type(email, "jamie@example.test");
    expect(save).toBeEnabled();
    await actor.click(save);
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].path).toBe("/api/properties/owners/owner-1");
    expect(new Headers(writes[0].init.headers).get("X-Workspace-Id")).toBe(
      "workspace-a",
    );
    expect(JSON.parse(String(writes[0].init.body))).toMatchObject({
      mtdReportingEnabled: true,
      taxInvitationEmail: "jamie@example.test",
      firstName: "Jamie",
      lastName: "Smith",
    });
    expect(
      await screen.findByText(/Invitation pending for jamie@example.test/),
    ).toHaveTextContent("Invitation email has not yet been sent.");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("enables MTD for an already linked owner without requesting an email", async () => {
    const owner = {
      id: "owner-1",
      ownerType: "individual",
      firstName: "Jamie",
      middleNames: null,
      lastName: "Smith",
      companyName: null,
      mtdReportingEnabled: false,
      accountLinked: true,
      taxInvitationEmail: null,
    };
    const writes: RequestInit[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_path: string, init: RequestInit) => {
        if (init?.method === "PUT") {
          writes.push(init);
          return new Response(
            JSON.stringify({ ...owner, mtdReportingEnabled: true }),
            {
              status: 200,
            },
          );
        }
        return new Response(JSON.stringify({ owner, properties: [] }), {
          status: 200,
        });
      }),
    );
    const actor = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <WorkspaceSelectionContext.Provider
          value={{
            id: "workspace-a",
            name: "Test",
            createdAt: "2026-01-01",
            role: "owner",
          }}
        >
          <OwnerDetailPage id="owner-1" />
        </WorkspaceSelectionContext.Provider>
      </QueryClientProvider>,
    );
    await actor.click(
      await screen.findByRole("button", { name: "Enable MTD reporting" }),
    );
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(JSON.parse(String(writes[0].body))).toMatchObject({
      mtdReportingEnabled: true,
      taxInvitationEmail: null,
    });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByText("Account linked")).toBeVisible();
    expect(screen.getByText(/Preference: Use RealBalance/)).toBeVisible();
  });
});
