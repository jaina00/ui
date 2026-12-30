import { describe, expect, it } from "vitest";
import {
  accountInitials,
  activeNavigationGroup,
  navigationGroups,
  userDisplayName,
} from "./navigation";

describe("authenticated navigation", () => {
  it("keeps the agreed product order and child labels", () => {
    expect(navigationGroups.map((group) => group.label)).toEqual([
      "Properties",
      "Tenancies",
      "Compliance",
      "Bookkeeping",
      "Tax",
      "Documents",
      "Payments",
      "Reports",
    ]);
    expect(
      navigationGroups.find((group) => group.label === "Tax")?.items,
    ).toEqual([
      { label: "MTD for Income Tax", href: "/dashboard" },
      { label: "Self Assessment" },
      { label: "VAT" },
    ]);
    expect(
      navigationGroups.find((group) => group.label === "Properties")?.items,
    ).toEqual([
      { label: "All properties", href: "/properties" },
      { label: "Ownership", href: "/properties/ownership" },
      { label: "Mortgages", href: "/properties/mortgages" },
    ]);
  });

  it("maps preserved tax routes to the Tax menu and uses real name parts", () => {
    expect(activeNavigationGroup("/dashboard")).toBe("Tax");
    expect(activeNavigationGroup("/hmrc/obligations")).toBe("Tax");
    expect(activeNavigationGroup("/home")).toBeNull();
    expect(activeNavigationGroup("/properties/new")).toBe("Properties");
    expect(accountInitials("Abhishek Jain")).toBe("AJ");
    expect(
      userDisplayName({
        id: "user-1",
        email: "abhishek@example.test",
        first_name: "Abhishek",
        middle_names: "Kumar",
        last_name: "Jain",
      }),
    ).toBe("Abhishek Kumar Jain");
  });
});
