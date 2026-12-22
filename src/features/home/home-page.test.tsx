import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "./home-page";
import { WorkspaceSelectionContext } from "@/features/auth/dashboard-layout";

function show(firstName: string, propertyCount?: number) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation((url: string) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            url.includes("/api/properties")
              ? propertyCount === undefined
                ? {}
                : { total: propertyCount, properties: [] }
              : {
                  id: "user-1",
                  email: "abhishek@example.com",
                  first_name: firstName,
                  middle_names: null,
                  last_name: "Jain",
                },
          ),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <WorkspaceSelectionContext.Provider
        value={{
          id: "workspace-1",
          name: "Test",
          createdAt: "2026-01-01",
          role: "owner",
        }}
      >
        <HomePage />
      </WorkspaceSelectionContext.Provider>
    </QueryClientProvider>,
  );
}

describe("authenticated home", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it("welcomes the signed-in user and does not fabricate counts or activities", async () => {
    show("Abhishek");
    expect(
      await screen.findByRole("heading", { name: "Welcome, Abhishek" }),
    ).toBeVisible();
    expect(
      screen.getByLabelText("Properties count unavailable"),
    ).toHaveTextContent("—");
    expect(
      screen.getByLabelText("Tenancies count unavailable"),
    ).toHaveTextContent("—");
    expect(screen.getByText("No activities to display")).toBeVisible();
    expect(
      screen.getByText(
        "Your upcoming tax deadlines, tenancy dates and compliance renewals will appear here.",
      ),
    ).toBeVisible();
  });
  it("shows the persisted registered property count", async () => {
    show("Abhishek", 3);
    expect(await screen.findByText("3")).toBeVisible();
    expect(
      screen.getByLabelText("Tenancies count unavailable"),
    ).toHaveTextContent("—");
  });
});
