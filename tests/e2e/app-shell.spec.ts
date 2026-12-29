import { expect, test } from "@playwright/test";

async function mockAccount(page: import("@playwright/test").Page) {
  await page.route("**/api/workspaces", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "[]",
    }),
  );
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user-1",
        email: "abhishek@example.test",
        first_name: "Abhishek",
        middle_names: null,
        last_name: "Jain",
      }),
    }),
  );
}

test("authenticated home and expanded Tax navigation", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mockAccount(page);
  await page.goto("/home");
  await expect(
    page.getByRole("heading", { name: "Welcome, Abhishek" }),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Application sidebar" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(
    page.getByRole("button", { name: "Account menu for Abhishek Jain" }),
  ).toContainText("AJ");
  await expect(page.getByText("No activities to display")).toBeVisible();
  await page.screenshot({
    path: "artifacts/authenticated-home.png",
    fullPage: true,
  });

  await page.getByRole("button", { name: "Tax" }).click();
  await expect(page.getByRole("button", { name: "Tax" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(
    page.getByRole("link", { name: "MTD for Income Tax" }),
  ).toHaveAttribute("href", "/dashboard");
  await expect(
    page.getByRole("button", { name: "Self Assessment" }),
  ).toBeDisabled();
  await page.screenshot({
    path: "artifacts/authenticated-tax-menu.png",
    fullPage: true,
  });

  await page.getByRole("button", { name: "Properties" }).click();
  await expect(page.getByRole("button", { name: "Tax" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(
    page.getByRole("link", { name: "All properties" }),
  ).toHaveAttribute("href", "/properties");
  await expect(page.getByRole("link", { name: "Ownership" })).toHaveAttribute(
    "href",
    "/properties/ownership",
  );
});

test("mobile navigation opens and closes without horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockAccount(page);
  await page.goto("/home");
  await expect(
    page.getByRole("heading", { name: "Welcome, Abhishek" }),
  ).toBeVisible();
  const openMenu = page.getByRole("button", { name: "Open navigation" });
  await expect(openMenu).toBeVisible();
  await openMenu.click();
  await expect(page.getByRole("button", { name: "Close menu" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Tax" })).toBeVisible();
  await page.getByRole("button", { name: "Tax" }).click();
  await expect(
    page.getByRole("link", { name: "MTD for Income Tax" }),
  ).toBeVisible();
  await page.screenshot({
    path: "artifacts/authenticated-mobile-menu.png",
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await expect(openMenu).toHaveAttribute("aria-expanded", "false");
  await expect(openMenu).toBeFocused();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
