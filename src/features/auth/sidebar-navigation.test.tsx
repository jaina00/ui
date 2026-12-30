import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SidebarNavigation } from "./sidebar-navigation";

const { path } = vi.hoisted(() => ({ path: { value: "/home" } }));
vi.mock("next/navigation", () => ({ usePathname: () => path.value }));
const user = {
  id: "user-1",
  first_name: "Abhishek",
  middle_names: null,
  last_name: "Jain",
  email: "abhishek@example.com",
};
function show(
  open = false,
  onClose = vi.fn(),
  onSignOut = vi.fn(),
  restrictedPropertyAccess = false,
) {
  return render(
    <SidebarNavigation
      user={user}
      open={open}
      onClose={onClose}
      onSignOut={onSignOut}
      signingOut={false}
      restrictedPropertyAccess={restrictedPropertyAccess}
    />,
  );
}

describe("sidebar navigation", () => {
  afterEach(() => {
    cleanup();
    path.value = "/home";
  });

  it("hides ownership and mortgages from restricted property access", async () => {
    const actor = userEvent.setup();
    show(false, vi.fn(), vi.fn(), true);
    await actor.click(
      screen.getByRole("button", { name: "Properties", hidden: true }),
    );
    expect(
      screen.queryByRole("link", { name: "Ownership", hidden: true }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: "Mortgages", hidden: true }),
    ).toBeNull();
  });

  it("expands only one product area and leaves unsupported destinations as no-ops", async () => {
    const actor = userEvent.setup();
    show();
    const nav = screen.getByRole("navigation", {
      name: "Main navigation",
      hidden: true,
    });
    expect(
      within(nav).getByRole("link", { name: "Home", hidden: true }),
    ).toHaveAttribute("href", "/home");
    expect(
      screen.getByRole("link", { name: "Settings", hidden: true }),
    ).toHaveAttribute("href", "/settings/members");
    expect(
      within(nav).getByRole("button", { name: "Tax", hidden: true }),
    ).toHaveAttribute("aria-expanded", "false");
    await actor.click(
      within(nav).getByRole("button", { name: "Tax", hidden: true }),
    );
    expect(
      within(nav).getByRole("button", { name: "Tax", hidden: true }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      within(nav).getByRole("link", {
        name: "MTD for Income Tax",
        hidden: true,
      }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      within(nav).getByRole("button", { name: "VAT", hidden: true }),
    ).toBeDisabled();
    await actor.click(
      within(nav).getByRole("button", { name: "Properties", hidden: true }),
    );
    expect(
      within(nav).getByRole("button", { name: "Tax", hidden: true }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(
      within(nav).getByRole("link", { name: "All properties", hidden: true }),
    ).toHaveAttribute("href", "/properties");
  });

  it("expands the active tax route and exposes the user's actual initials and sign-out", async () => {
    path.value = "/dashboard";
    const onSignOut = vi.fn();
    show(false, vi.fn(), onSignOut);
    const actor = userEvent.setup();
    expect(
      screen.getByRole("button", { name: "Tax", hidden: true }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("link", { name: "MTD for Income Tax", hidden: true }),
    ).toHaveAttribute("aria-current", "page");
    const account = screen.getByRole("button", {
      name: "Account menu for Abhishek Jain",
      hidden: true,
    });
    expect(account).toHaveTextContent("AJ");
    await actor.click(account);
    await actor.click(
      screen.getByRole("menuitem", { name: "Sign out", hidden: true }),
    );
    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it("closes the mobile panel with Escape", () => {
    const onClose = vi.fn();
    show(true, onClose);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
