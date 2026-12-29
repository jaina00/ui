import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { InvitationModal } from "./invitation-modal";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows invitation errors after blur and disables invalid submission", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  const actor = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <InvitationModal
        workspaceId="workspace-1"
        userId="user-1"
        initialRole="full_access"
        onClose={vi.fn()}
      />
    </QueryClientProvider>,
  );
  const dialog = screen.getByRole("dialog", { name: "Add member" });
  expect(within(dialog).queryByRole("alert")).toBeNull();
  expect(
    within(dialog).getByRole("button", { name: "Add member" }),
  ).toBeDisabled();
  const firstName = within(dialog).getByRole("textbox", { name: "First name" });
  const lastName = within(dialog).getByRole("textbox", { name: "Last name" });
  const email = within(dialog).getByRole("textbox", { name: "Email address" });
  for (const field of [firstName, lastName, email]) {
    await actor.click(field);
    await actor.tab();
  }
  expect(within(dialog).getByText("Enter a first name.")).toBeVisible();
  expect(within(dialog).getByText("Enter a last name.")).toBeVisible();
  expect(within(dialog).getByText("Enter an email address.")).toBeVisible();
  expect(firstName).toHaveAttribute("aria-invalid", "true");
  await actor.type(firstName, "   ");
  expect(within(dialog).getByText("Enter a first name.")).toBeVisible();
  await actor.type(firstName, "Jamie");
  expect(within(dialog).queryByText("Enter a first name.")).toBeNull();
  await actor.type(email, "not-an-email");
  expect(
    within(dialog).getByText("Enter a valid email address."),
  ).toBeVisible();
  await actor.clear(email);
  await actor.type(email, "jamie@example.com");
  expect(within(dialog).queryByText("Enter a valid email address.")).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});
