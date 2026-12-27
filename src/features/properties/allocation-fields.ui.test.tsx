import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";
import { AllocationFields, emptyAllocation } from "./allocation-fields";

const owners = [
  {
    id: "current",
    ownerType: "individual",
    firstName: "Alex",
    middleNames: null,
    lastName: "Smith",
    companyName: null,
    propertyCount: 0,
    taxEntityId: null,
    isCurrentUser: true,
  },
  {
    id: "jamie",
    ownerType: "individual",
    firstName: "Jamie",
    middleNames: null,
    lastName: "Smith",
    companyName: null,
    propertyCount: 0,
    taxEntityId: null,
    isCurrentUser: false,
  },
  {
    id: "robin",
    ownerType: "individual",
    firstName: "Robin",
    middleNames: null,
    lastName: "Jones",
    companyName: null,
    propertyCount: 0,
    taxEntityId: null,
    isCurrentUser: false,
  },
];

function show() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(owners), { status: 200 })),
  );
  function Form() {
    const [value, setValue] = useState(emptyAllocation);
    return <AllocationFields value={value} onChange={setValue} />;
  }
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
        <Form />
      </WorkspaceSelectionContext.Provider>
    </QueryClientProvider>,
  );
  return client;
}

describe("income and expense split", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("starts at 50/50, rounds an added owner to 100%, and prevents duplicates", async () => {
    const client = show();
    await waitFor(() =>
      expect(
        client.getQueryData(["property-owners", "workspace-a"]),
      ).toBeDefined(),
    );
    const actor = userEvent.setup();
    await actor.click(screen.getByText("I own it jointly"));

    expect(screen.queryByPlaceholderText("Search owners")).toBeNull();
    expect(
      screen
        .getAllByLabelText("Share (%)")
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["50", "50"]);
    expect(screen.getByText(/Total allocation:/)).toHaveTextContent("100%");
    expect(
      screen.getByRole("link", { name: "Create new owner" }),
    ).toHaveAttribute(
      "href",
      "/properties/owners/new?returnTo=/properties/new",
    );

    await actor.selectOptions(
      screen.getByRole("combobox", { name: "Owner 2" }),
      "jamie",
    );
    await actor.click(
      screen.getByRole("button", { name: "Split with another owner" }),
    );
    expect(
      screen
        .getAllByLabelText("Share (%)")
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["33.33", "33.33", "33.34"]);
    expect(screen.getByText(/Total allocation:/)).toHaveTextContent("100%");
    expect(
      screen.getByText(/Rental income is generally split equally/),
    ).toBeVisible();
    expect(
      within(screen.getByRole("combobox", { name: "Owner 3" })).getByRole(
        "option",
        { name: "Jamie Smith" },
      ),
    ).toBeDisabled();
    await actor.click(screen.getByRole("button", { name: "Remove owner 3" }));
    expect(
      screen
        .getAllByLabelText("Share (%)")
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["50", "50"]);
    expect(screen.getByText(/Total allocation:/)).toHaveTextContent("100%");

    fireEvent.change(screen.getByLabelText(/Allocation start date/), {
      target: { value: "2026-12-12" },
    });
    expect(screen.getByText("12 December 2026")).toBeVisible();
    expect(screen.getByLabelText(/Allocation start date/)).toHaveValue(
      "2026-12-12",
    );
  });

  it("preserves customised percentages when another owner is added", async () => {
    const client = show();
    await waitFor(() =>
      expect(
        client.getQueryData(["property-owners", "workspace-a"]),
      ).toBeDefined(),
    );
    const actor = userEvent.setup();
    await actor.click(screen.getByText("I own it jointly"));
    await actor.clear(screen.getAllByLabelText("Share (%)")[0]);
    await actor.type(screen.getAllByLabelText("Share (%)")[0], "20");
    expect(
      screen
        .getAllByLabelText("Share (%)")
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["20", "80"]);
    expect(screen.getByRole("link", { name: "Form 17" })).toBeVisible();
    await actor.click(
      screen.getByRole("button", { name: "Split with another owner" }),
    );
    expect(
      screen
        .getAllByLabelText("Share (%)")
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["20", "80", "0"]);
    await actor.click(screen.getByRole("button", { name: "Remove owner 3" }));
    expect(
      screen
        .getAllByLabelText("Share (%)")
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(["20", "80"]);
  });
});
