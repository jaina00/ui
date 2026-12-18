import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "./home-page";

function show(name: string | null) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: "user-1",
          email: "abhishek@example.com",
          display_name: name,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <HomePage />
    </QueryClientProvider>,
  );
}

describe("authenticated home", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
  it("welcomes the signed-in user and does not fabricate counts or activities", async () => {
    show("Abhishek Jain");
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
  it("uses a neutral greeting when the account has no name", async () => {
    show(null);
    expect(
      await screen.findByRole("heading", { name: "Welcome, there" }),
    ).toBeVisible();
  });
});
