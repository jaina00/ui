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
import { WorkspaceSetup } from "./workspace-setup";

const { replace, workspaceId } = vi.hoisted(() => ({
  replace: vi.fn(),
  workspaceId: "workspace-1",
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams({ workspaceId }),
}));

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const currentUser = {
  id: "user-1",
  email: "alex@example.com",
  first_name: "alex",
  middle_names: "Lee",
  last_name: "Taylor",
};
const workspace = {
  id: workspaceId,
  name: "Alex Taylor's Property Business",
  role: "owner",
  createdAt: "2026-12-27T00:00:00Z",
};

function renderSetup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <WorkspaceSetup />
    </QueryClientProvider>,
  );
}

describe("post-registration workspace setup", () => {
  beforeEach(() => {
    replace.mockClear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("continues through both steps without renaming or inviting anyone", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(currentUser))
      .mockResolvedValueOnce(response(workspace))
      .mockResolvedValueOnce(response([]));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderSetup();

    expect(
      await screen.findByDisplayValue("Alex Taylor's Property Business"),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Welcome to RealBalance, Alex!",
      }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 2, name: "Set up your workspace" }),
    ).toBeVisible();
    expect(
      screen.getByText("Keep our suggested name or choose your own."),
    ).toBeVisible();
    expect(
      screen.getByText(/A dedicated space for your property business/),
    ).toBeVisible();
    const progress = screen.getByRole("list", { name: "Setup progress" });
    expect(progress).toHaveTextContent("Workspace");
    expect(progress).toHaveTextContent("Members");
    expect(screen.queryByText("Workspace owner")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByRole("heading", {
        name: "Add members to your workspace",
      }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "Adding members is optional. You can invite them anytime.",
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "Pending invitations" }),
    ).toBeNull();
    await user.click(screen.getByRole("button", { name: "Go to dashboard" }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/home"));
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(window.sessionStorage.getItem("realbalance-workspace:user-1")).toBe(
      workspaceId,
    );
    expect(
      window.sessionStorage.getItem("realbalance-active-workspace-id"),
    ).toBe(workspaceId);
  });

  it("saves an edited name before selecting the workspace", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(currentUser))
      .mockResolvedValueOnce(response(workspace))
      .mockResolvedValueOnce(
        response({ ...workspace, name: "Family properties" }),
      )
      .mockResolvedValueOnce(response([]));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderSetup();

    const input = await screen.findByLabelText("Workspace name");
    await user.clear(input);
    await user.type(input, "Family properties");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByRole("heading", {
        name: "Add members to your workspace",
      }),
    ).toBeVisible();
    expect(screen.queryByText("Family properties")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByLabelText("Workspace name")).toHaveValue(
      "Family properties",
    );
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Go to dashboard" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/home"));
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      `/api/workspaces/${workspaceId}`,
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ name: "Family properties" }),
      }),
    );
  });

  it("keeps the user on setup when renaming fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(currentUser))
      .mockResolvedValueOnce(response(workspace))
      .mockResolvedValueOnce(
        response(
          { error: "internal_error", message: "Unable to rename workspace" },
          500,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    renderSetup();

    const input = await screen.findByLabelText("Workspace name");
    await user.clear(input);
    await user.type(input, "Family properties");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to rename workspace",
    );
    expect(replace).not.toHaveBeenCalled();
    expect(
      window.sessionStorage.getItem("realbalance-active-workspace-id"),
    ).toBeNull();
  });

  it("saves multiple unsent invitations and removes a pending invitation", async () => {
    let invitations: Record<string, unknown>[] = [];
    const fetchMock = vi.fn(async (path: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (path === "/api/auth/me") return response(currentUser);
      if (path === `/api/workspaces/${workspaceId}`) return response(workspace);
      if (path === `/api/workspaces/${workspaceId}/invitations`) {
        if (method === "GET") return response(invitations);
        if (method === "POST") {
          const input = JSON.parse(String(init?.body));
          const invitation = {
            ...input,
            id: `invitation-${invitations.length + 1}`,
            workspaceId,
            expiresAt: "2099-01-01T00:00:00Z",
            acceptedAt: null,
            cancelledAt: null,
          };
          invitations = [...invitations, invitation];
          return response(invitation, 201);
        }
      }
      if (
        path === `/api/workspaces/${workspaceId}/invitations/invitation-1` &&
        method === "DELETE"
      ) {
        invitations = invitations.filter(
          (invitation) => invitation.id !== "invitation-1",
        );
        return new Response(null, { status: 204 });
      }
      throw new Error(`Unexpected request: ${method} ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const actor = userEvent.setup();
    renderSetup();
    await actor.click(await screen.findByRole("button", { name: "Continue" }));
    expect(
      screen.queryByRole("region", { name: "Pending invitations" }),
    ).toBeNull();

    async function addFromCard(
      cardName: string,
      firstName: string,
      email: string,
      role: string,
    ) {
      const card = screen
        .getByRole("heading", { name: cardName })
        .closest("div")!.parentElement!.parentElement!;
      await actor.click(
        within(card).getByRole("button", { name: "Add member" }),
      );
      const dialog = screen.getByRole("dialog", { name: "Add member" });
      expect(
        within(dialog).getByRole("combobox", { name: "Access level" }),
      ).toHaveValue(role);
      await actor.type(
        within(dialog).getByRole("textbox", { name: "First name" }),
        firstName,
      );
      await actor.type(
        within(dialog).getByRole("textbox", { name: "Last name" }),
        "Guest",
      );
      await actor.type(
        within(dialog).getByRole("textbox", { name: "Email address" }),
        email,
      );
      await actor.click(
        within(dialog).getByRole("button", { name: "Add member" }),
      );
      expect(await screen.findByText(`${firstName} Guest`)).toBeVisible();
    }

    await addFromCard(
      "Full access member",
      "Jamie",
      "jamie@example.test",
      "full_access",
    );
    await addFromCard(
      "Restricted access member",
      "Robin",
      "robin@example.test",
      "restricted_access",
    );
    expect(
      screen.getByRole("heading", { name: "Full access member" }),
    ).toHaveClass("text-member-full-foreground");
    expect(
      screen.getByRole("heading", { name: "Restricted access member" }),
    ).toHaveClass("text-member-restricted-foreground");
    expect(
      screen.getByText("Invitation emails have not been sent."),
    ).toBeVisible();
    expect(screen.queryByText("Email not sent")).toBeNull();
    expect(screen.getByText("Full access")).toHaveClass(
      "bg-member-full-surface",
    );
    expect(screen.getByText("Restricted access")).toHaveClass(
      "bg-member-restricted-surface",
    );
    const posts = fetchMock.mock.calls.filter(
      ([, init]) => init?.method === "POST",
    );
    expect(posts).toHaveLength(2);
    expect(JSON.parse(String(posts[0][1]?.body)).role).toBe("full_access");
    expect(JSON.parse(String(posts[1][1]?.body)).role).toBe(
      "restricted_access",
    );
    expect(
      posts.every(([, init]) => !String(init?.body).includes("token")),
    ).toBe(true);

    const firstRow = screen.getByText("Jamie Guest").closest("li")!;
    expect(
      within(firstRow).getByRole("button", {
        name: "Cancel invitation for Jamie Guest",
      }),
    ).toHaveAttribute("title", "Cancel invitation");
    expect(within(firstRow).getByRole("tooltip")).toHaveTextContent(
      "Cancel invitation",
    );
    await actor.click(
      within(firstRow).getByRole("button", {
        name: "Cancel invitation for Jamie Guest",
      }),
    );
    expect(
      screen.getByRole("group", { name: "Cancel invitation confirmation" }),
    ).toBeVisible();
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === "DELETE"),
    ).toBe(false);
    await actor.click(screen.getByRole("button", { name: "Keep invitation" }));
    expect(screen.getByText("Jamie Guest")).toBeVisible();
    await actor.click(
      within(firstRow).getByRole("button", {
        name: "Cancel invitation for Jamie Guest",
      }),
    );
    await actor.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );
    await waitFor(() => expect(screen.queryByText("Jamie Guest")).toBeNull());
    expect(screen.getByText("Robin Guest")).toBeVisible();
  });

  it("groups pending invitations by access level and sorts names within each group", async () => {
    const invitations = [
      ["Zoe", "restricted_access"],
      ["Zoe", "full_access"],
      ["Amy", "restricted_access"],
      ["Amy", "full_access"],
    ].map(([firstName, role], index) => ({
      id: `invitation-${index}`,
      workspaceId,
      firstName,
      lastName: "Guest",
      email: `${firstName.toLowerCase()}-${role}@example.test`,
      role,
      expiresAt: "2099-01-01T00:00:00Z",
      acceptedAt: null,
      cancelledAt: null,
    }));
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(response(currentUser))
        .mockResolvedValueOnce(response(workspace))
        .mockResolvedValueOnce(response(invitations)),
    );
    const actor = userEvent.setup();
    renderSetup();
    await actor.click(await screen.findByRole("button", { name: "Continue" }));

    const section = await screen.findByRole("region", {
      name: "Pending invitations",
    });
    expect(
      within(section)
        .getAllByRole("listitem")
        .map((row) => row.querySelector("p")?.textContent),
    ).toEqual(["Amy Guest", "Zoe Guest", "Amy Guest", "Zoe Guest"]);
    expect(
      within(section)
        .getAllByRole("listitem")
        .map(
          (row) =>
            within(row).getByText(/^(Full|Restricted) access$/).textContent,
        ),
    ).toEqual([
      "Full access",
      "Full access",
      "Restricted access",
      "Restricted access",
    ]);
  });
});
