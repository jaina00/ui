import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";
import { PropertyList } from "./property-list";

const property = (id: string, name: string, addressLine1: string) => ({
  id,
  name,
  addressLine1,
  addressLine2: null,
  townCity: "London",
  countyRegion: null,
  postcode: "SW1A 1AA",
  country: null,
  location: "uk",
  jurisdiction: "england_wales",
  propertyType: "residential",
  tenure: null,
  createdAt: "2026-01-01T00:00:00Z",
});

function show(
  mode: "portfolio" | "all",
  role: "owner" | "restricted_access" = "owner",
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <WorkspaceSelectionContext.Provider
        value={{
          id: "workspace-a",
          name: "Test",
          createdAt: "2026-01-01",
          role,
        }}
      >
        <PropertyList mode={mode} />
      </WorkspaceSelectionContext.Provider>
    </QueryClientProvider>,
  );
}

describe("property list", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("searches and sorts fetched properties without more API requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          total: 2,
          properties: [
            property("1", "Oak House", "1 Oak Street"),
            property("2", "Pine House", "9 Pine Road"),
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const actor = userEvent.setup();
    show("all");
    expect(await screen.findByText("Oak House")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await actor.type(
      screen.getByPlaceholderText("Name, address or postcode"),
      "pine",
    );
    expect(screen.queryByText("Oak House")).toBeNull();
    expect(screen.getByText("Pine House")).toBeVisible();
    await actor.clear(screen.getByPlaceholderText("Name, address or postcode"));
    await actor.click(screen.getByRole("button", { name: "Address" }));
    const rows = screen.getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Pine House");
    expect(rows[2]).toHaveTextContent("Oak House");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fetches every page once, then searches later pages locally", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      property(String(index), `Property ${index}`, `${index} Main Street`),
    );
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            total: 101,
            properties: url.includes("page=2")
              ? [property("last", "Last property", "999 Final Road")]
              : firstPage,
          }),
          { status: 200 },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const actor = userEvent.setup();
    show("portfolio");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await actor.type(
      screen.getByPlaceholderText("Name, address or postcode"),
      "Last property",
    );
    expect(screen.getByText("Last property")).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows assigned-property empty state without management actions for restricted access", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ total: 0, properties: [] }), {
          status: 200,
        }),
      ),
    );
    show("portfolio", "restricted_access");
    expect(
      await screen.findByText("No properties have been assigned to you."),
    ).toBeVisible();
    expect(screen.queryByRole("link", { name: "Add property" })).toBeNull();
  });
});
