import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";
import { OwnersPage } from "./owners-pages";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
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
});
