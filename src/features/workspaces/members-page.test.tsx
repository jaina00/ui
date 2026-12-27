import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";
import { MembersPage } from "./members-page";
import type { Workspace } from "./api";

vi.mock("@/features/auth/use-authenticated-user", () => ({
  useAuthenticatedUser: () => ({ data: { id: "user-owner" } }),
}));

const owner = {
  userId: "user-owner",
  firstName: "Alex",
  middleNames: null,
  lastName: "Owner",
  email: "alex@example.test",
  role: "owner",
  joinedAt: "2026-01-01T00:00:00Z",
  assignedPropertyCount: 0,
};
const restricted = {
  userId: "user-restricted",
  firstName: "Sam",
  middleNames: "Lee",
  lastName: "Member",
  email: "sam@example.test",
  role: "restricted_access",
  joinedAt: "2026-01-02T00:00:00Z",
  assignedPropertyCount: 1,
};

function response(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function renderPage(role: Workspace["role"] = "owner", id = "workspace-a") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const workspace: Workspace = {
    id,
    name: "Example workspace",
    role,
    createdAt: "2026-01-01T00:00:00Z",
  };
  return render(
    <QueryClientProvider client={queryClient}>
      <WorkspaceSelectionContext.Provider value={workspace}>
        <MembersPage />
      </WorkspaceSelectionContext.Provider>
    </QueryClientProvider>,
  );
}

describe("workspace members settings", () => {
  let members: (typeof restricted)[];
  let assigned: string[];
  let invitations: Record<string, unknown>[];
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    members = [{ ...restricted }];
    assigned = ["property-1"];
    invitations = [
      {
        id: "invitation-1",
        workspaceId: "workspace-a",
        firstName: "Jamie",
        lastName: "Pending",
        email: "jamie@example.test",
        role: "full_access",
        expiresAt: "2099-01-01T00:00:00Z",
        acceptedAt: null,
        cancelledAt: null,
      },
      {
        id: "invitation-2",
        workspaceId: "workspace-a",
        firstName: "Past",
        lastName: "Invite",
        email: "past@example.test",
        role: "restricted_access",
        expiresAt: "2020-01-01T00:00:00Z",
        acceptedAt: null,
        cancelledAt: null,
      },
      {
        id: "invitation-3",
        workspaceId: "workspace-a",
        firstName: "Accepted",
        lastName: "Invite",
        email: "accepted@example.test",
        role: "full_access",
        expiresAt: "2099-01-01T00:00:00Z",
        acceptedAt: "2026-01-01T00:00:00Z",
        cancelledAt: null,
      },
    ];
    fetchMock = vi.fn(async (input: string, init?: RequestInit) => {
      const path = String(input);
      const method = init?.method ?? "GET";
      if (path === "/api/workspaces/workspace-a/members" && method === "GET")
        return response([owner, ...members]);
      if (
        path === "/api/workspaces/workspace-a/invitations" &&
        method === "GET"
      )
        return response(invitations);
      if (
        path === "/api/workspaces/workspace-a/invitations" &&
        method === "POST"
      ) {
        const body = JSON.parse(String(init?.body));
        const invitation = {
          ...body,
          id: `invitation-${invitations.length + 1}`,
          workspaceId: "workspace-a",
          expiresAt: "2099-01-01T00:00:00Z",
          acceptedAt: null,
          cancelledAt: null,
        };
        invitations = [...invitations, invitation];
        return response(invitation, 201);
      }
      if (
        path ===
          "/api/workspaces/workspace-a/members/user-restricted/properties" &&
        method === "GET"
      )
        return response({ propertyIds: assigned });
      if (path === "/api/properties?page=1&pageSize=100" && method === "GET")
        return response({
          properties: [
            {
              id: "property-1",
              name: "North house",
              addressLine1: "1 North Street",
            },
            { id: "property-2", name: null, addressLine1: "2 South Street" },
          ],
          total: 2,
        });
      if (
        path ===
          "/api/workspaces/workspace-a/members/user-restricted/properties" &&
        method === "PUT"
      ) {
        assigned = JSON.parse(String(init?.body)).propertyIds;
        members = members.map((member) => ({
          ...member,
          assignedPropertyCount: assigned.length,
        }));
        return response(null, 204);
      }
      if (
        path === "/api/workspaces/workspace-a/members/user-restricted" &&
        method === "PATCH"
      ) {
        members = members.map((member) => ({
          ...member,
          role: JSON.parse(String(init?.body)).role,
          assignedPropertyCount: 0,
        }));
        return response(null, 204);
      }
      if (
        path === "/api/workspaces/workspace-a/members/user-restricted" &&
        method === "DELETE"
      ) {
        members = [];
        return response(null, 204);
      }
      if (
        path === "/api/workspaces/workspace-a/invitations/invitation-1" &&
        method === "DELETE"
      ) {
        invitations = invitations.filter(
          (invitation) => invitation.id !== "invitation-1",
        );
        return response(null, 204);
      }
      throw new Error(`Unexpected request: ${method} ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows active members and pending invitations without enabling email delivery", async () => {
    renderPage();
    expect(await screen.findByText("Sam Lee Member")).toBeVisible();
    expect(screen.getByText("sam@example.test")).toBeVisible();
    expect(screen.getByText("1 property assigned")).toBeVisible();
    expect(screen.getByText("Jamie Pending")).toBeVisible();
    expect(screen.queryByText("Past Invite")).toBeNull();
    expect(screen.queryByText("Accepted Invite")).toBeNull();
    expect(
      screen.getByText(/Saved invitations have not been emailed/),
    ).toBeVisible();
    expect(screen.getByText("Full access")).toHaveClass(
      "bg-member-full-surface",
    );
    expect(screen.getByText("Restricted access")).toHaveClass(
      "bg-member-restricted-surface",
    );
    expect(screen.queryByRole("button", { name: /resend/i })).toBeNull();
    const ownerRow = screen.getByText("Alex Owner").closest("tr")!;
    expect(
      within(ownerRow).queryByRole("button", { name: "Remove" }),
    ).toBeNull();
    expect(within(ownerRow).queryByRole("combobox")).toBeNull();
  });

  it("orders full access members and invitations alphabetically before restricted access", async () => {
    const people: Array<[string, "full_access" | "restricted_access"]> = [
      ["Zoe", "restricted_access"],
      ["Zoe", "full_access"],
      ["Amy", "restricted_access"],
      ["Amy", "full_access"],
    ];
    members = people.map(([firstName, role], index) => ({
      ...restricted,
      userId: `user-${index}`,
      firstName,
      lastName: "Member",
      email: `${firstName.toLowerCase()}-${role}@example.test`,
      role,
    }));
    invitations = people.map(([firstName, role], index) => ({
      id: `invitation-${index}`,
      workspaceId: "workspace-a",
      firstName,
      lastName: "Invite",
      email: `${firstName.toLowerCase()}-${role}@example.test`,
      role,
      expiresAt: "2099-01-01T00:00:00Z",
      acceptedAt: null,
      cancelledAt: null,
    }));
    renderPage();

    await screen.findAllByText("Amy Lee Member");
    const active = screen
      .getByRole("heading", { name: "Active members" })
      .closest("section")!;
    expect(
      within(active)
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.querySelector("td")?.textContent),
    ).toEqual([
      "Alex Owner",
      "Amy Lee Member",
      "Zoe Lee Member",
      "Amy Lee Member",
      "Zoe Lee Member",
    ]);

    await screen.findAllByText("Amy Invite");
    const pending = screen
      .getByRole("heading", { name: "Pending invitations" })
      .closest("section")!;
    expect(
      within(pending)
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.querySelector("td")?.textContent),
    ).toEqual(["Amy Invite", "Zoe Invite", "Amy Invite", "Zoe Invite"]);
  });

  it("uses the shared modal to save an unsent invitation from settings", async () => {
    const actor = userEvent.setup();
    renderPage();
    await actor.click(
      await screen.findByRole("button", { name: "Add member" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Add member" });
    expect(
      within(dialog).getByText(/No invitation email will be sent yet/),
    ).toBeVisible();
    await actor.type(
      within(dialog).getByRole("textbox", { name: "First name" }),
      "Taylor",
    );
    await actor.type(
      within(dialog).getByRole("textbox", { name: "Last name" }),
      "Guest",
    );
    await actor.type(
      within(dialog).getByRole("textbox", { name: "Email address" }),
      "taylor@example.test",
    );
    await actor.selectOptions(
      within(dialog).getByRole("combobox", { name: "Access level" }),
      "restricted_access",
    );
    await actor.click(
      within(dialog).getByRole("button", { name: "Add member" }),
    );
    expect(await screen.findByText("Taylor Guest")).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    const posted = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "POST",
    );
    expect(JSON.parse(String(posted?.[1]?.body))).toEqual({
      firstName: "Taylor",
      lastName: "Guest",
      email: "taylor@example.test",
      role: "restricted_access",
    });
    expect(screen.queryByText("Email not sent")).toBeNull();
  });

  it("allows zero assigned properties and changes the invited member role", async () => {
    const actor = userEvent.setup();
    renderPage();
    await actor.click(
      await screen.findByRole("button", { name: "Assign properties" }),
    );
    await actor.click(
      await screen.findByRole("checkbox", { name: "North house" }),
    );
    await actor.click(
      screen.getByRole("button", { name: "Save property access" }),
    );
    await waitFor(() =>
      expect(screen.getByText("No properties assigned")).toBeVisible(),
    );
    const assignment = fetchMock.mock.calls.find(
      ([path, init]) =>
        path ===
          "/api/workspaces/workspace-a/members/user-restricted/properties" &&
        init?.method === "PUT",
    );
    expect(JSON.parse(String(assignment?.[1]?.body))).toEqual({
      propertyIds: [],
    });
    await actor.selectOptions(
      screen.getByRole("combobox", { name: "Role for Sam Lee Member" }),
      "full_access",
    );
    await waitFor(() =>
      expect(
        within(screen.getByText("Sam Lee Member").closest("tr")!).getByText(
          "All properties",
        ),
      ).toBeVisible(),
    );
    expect(
      fetchMock.mock.calls.some(
        ([path, init]) =>
          path === "/api/workspaces/workspace-a/members/user-restricted" &&
          init?.method === "PATCH",
      ),
    ).toBe(true);
  });

  it("confirms member removal and cancels a pending invitation", async () => {
    const actor = userEvent.setup();
    renderPage();
    await actor.click(await screen.findByRole("button", { name: "Remove" }));
    expect(
      screen.getByRole("group", { name: "Remove member confirmation" }),
    ).toBeVisible();
    await actor.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE"),
    ).toBe(false);
    await actor.click(screen.getByRole("button", { name: "Remove" }));
    await actor.click(screen.getByRole("button", { name: "Confirm removal" }));
    await waitFor(() =>
      expect(screen.queryByText("Sam Lee Member")).toBeNull(),
    );
    await actor.click(
      screen.getByRole("button", { name: "Cancel invitation" }),
    );
    await waitFor(() =>
      expect(screen.getByText("No pending invitations.")).toBeVisible(),
    );
  });

  it("does not request administration data for non-owners", () => {
    renderPage("full_access");
    expect(
      screen.getByText(
        "Only the workspace owner can manage members and invitations.",
      ),
    ).toBeVisible();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps a delayed response from a previous workspace out of the selected workspace", async () => {
    let resolvePrevious!: (value: Response) => void;
    const previous = new Promise<Response>((resolve) => {
      resolvePrevious = resolve;
    });
    fetchMock.mockImplementation(async (path: string) => {
      if (path === "/api/workspaces/workspace-a/members") return previous;
      if (path === "/api/workspaces/workspace-b/members")
        return response([
          {
            ...owner,
            userId: "other-owner",
            firstName: "Other",
            email: "other@example.test",
          },
        ]);
      if (path.endsWith("/invitations")) return response([]);
      throw new Error(`Unexpected request: ${path}`);
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const workspace = (id: string): Workspace => ({
      id,
      name: id,
      role: "owner",
      createdAt: "2026-01-01T00:00:00Z",
    });
    const view = (id: string) => (
      <QueryClientProvider client={client}>
        <WorkspaceSelectionContext.Provider value={workspace(id)}>
          <MembersPage />
        </WorkspaceSelectionContext.Provider>
      </QueryClientProvider>
    );
    const rendered = render(view("workspace-a"));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/workspaces/workspace-a/members",
        expect.anything(),
      ),
    );
    rendered.rerender(view("workspace-b"));
    expect(await screen.findByText("Other Owner")).toBeVisible();
    resolvePrevious(response([owner, restricted]));
    await waitFor(() =>
      expect(
        client.getQueryData(["workspace-members", "user-owner", "workspace-a"]),
      ).toBeDefined(),
    );
    expect(screen.queryByText("Sam Lee Member")).toBeNull();
    expect(screen.getByText("Other Owner")).toBeVisible();
  });
});
