import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";
import { PropertyRegistration } from "./property-registration";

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
const draftKey = `property-registration-draft:${workspace.id}`;
const structure = {
  id: "structure-a",
  name: "Family split",
  versionId: "version-a",
  versionNumber: 1,
  assignedPropertyCount: 0,
  shares: [],
};

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <WorkspaceSelectionContext.Provider value={workspace}>
        <PropertyRegistration />
      </WorkspaceSelectionContext.Provider>
    </QueryClientProvider>,
  );
}

describe("property registration draft", () => {
  afterEach(() => {
    cleanup();
    sessionStorage.removeItem(draftKey);
    vi.unstubAllGlobals();
    push.mockClear();
  });

  it("keeps a failed submission for retry, then clears the completed journey", async () => {
    sessionStorage.removeItem(draftKey);
    const actor = userEvent.setup();
    const submittedKeys: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        submittedKeys.push(JSON.parse(String(init.body)).registrationKey);
        if (submittedKeys.length === 1)
          return new Response(JSON.stringify({ message: "Try again" }), {
            status: 500,
          });
        return new Response(JSON.stringify({ id: "property-a" }), {
          status: 201,
        });
      }
      return new Response(
        JSON.stringify(url.includes("ownership-structures") ? [structure] : []),
        { status: 200 },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    mount();

    await actor.selectOptions(
      screen.getByLabelText(/Jurisdiction/),
      "england_wales",
    );
    await actor.type(screen.getByLabelText(/Address line 1/), "1 High Street");
    await actor.type(screen.getByLabelText(/^Postcode/), "SW1A 1AA");
    await actor.click(screen.getByRole("button", { name: "Continue" }));
    await actor.selectOptions(
      await screen.findByRole("combobox", { name: /Ownership structure/ }),
      "version-a",
    );
    fireEvent.change(screen.getByLabelText(/Effective ownership start date/), {
      target: { value: "2021-04-21" },
    });
    await actor.click(screen.getByRole("button", { name: "Continue" }));
    await actor.click(screen.getByLabelText("No"));
    await actor.click(screen.getByRole("button", { name: "Continue" }));
    await actor.click(screen.getByRole("button", { name: "Add property" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your details are still here",
    );
    expect(screen.getByRole("heading", { name: "Review" })).toBeVisible();
    expect(JSON.parse(sessionStorage.getItem(draftKey)!).step).toBe(3);

    await actor.click(screen.getByRole("button", { name: "Add property" }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/properties/property-a?created=1"),
    );
    expect(submittedKeys).toHaveLength(2);
    expect(submittedKeys[1]).toBe(submittedKeys[0]);
    expect(sessionStorage.getItem(draftKey)).toBeNull();
    expect(
      screen.getByRole("heading", { name: "Property details" }),
    ).toBeVisible();
    expect(screen.getByLabelText(/Address line 1/)).toHaveValue("");

    cleanup();
    mount();
    expect(
      screen.getByRole("heading", { name: "Property details" }),
    ).toBeVisible();
    expect(screen.getByLabelText(/Address line 1/)).toHaveValue("");
    await waitFor(() =>
      expect(
        JSON.parse(sessionStorage.getItem(draftKey)!).input.registrationKey,
      ).not.toBe(submittedKeys[0]),
    );
  });
});
