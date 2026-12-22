import { expect, test } from "@playwright/test";

async function mockWorkspace(page: import("@playwright/test").Page) {
  await page.route("**/api/workspaces", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "11111111-1111-4111-8111-111111111111",
          name: "My workspace",
          createdAt: "2026-01-01",
          role: "owner",
        },
      ]),
    }),
  );
}

test("company ownership shows non-blocking tax guidance", async ({ page }) => {
  await mockWorkspace(page);
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user-1",
        email: "alex@example.test",
        first_name: "Alex",
        middle_names: null,
        last_name: "Smith",
      }),
    }),
  );
  await page.route("**/api/properties/owners", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "11111111-1111-4111-8111-111111111111",
          ownerType: "company",
          companyName: "Example Properties Ltd",
          firstName: null,
          middleNames: null,
          lastName: null,
          taxEntityId: null,
          propertyCount: 0,
          isPersonalIdentity: false,
        },
      ]),
    }),
  );
  await page.route("**/api/properties/owners/personal", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "null",
    }),
  );
  await page.goto("/properties/new");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption("11111111-1111-4111-8111-111111111111");
  await page.getByLabel("Jurisdiction").selectOption("england_wales");
  await page.getByLabel("Address line 1").fill("1 High Street");
  await page.getByLabel("Postcode", { exact: true }).fill("SW1A 1AA");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Limited company tax reporting")).toHaveCount(0);
  await page.getByText("It is owned by a limited company").click();
  await expect(page.getByText("Limited company tax reporting")).toBeVisible();
  await expect(
    page.getByText(
      "Company-owned properties are not subject to MTD for Income Tax.",
      { exact: false },
    ),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Company", exact: true })
    .selectOption("11111111-1111-4111-8111-111111111111");
  await page.getByLabel("Ownership start date").fill("2021-04-21");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Mortgage" })).toBeVisible();
});

test("ownership wizard fits a mobile viewport", async ({ page }) => {
  await mockWorkspace(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user-1",
        email: "alex@example.test",
        first_name: "Alex",
        middle_names: null,
        last_name: "Smith",
      }),
    }),
  );
  await page.route("**/api/properties/owners", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await page.route("**/api/properties/owners/personal", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "null",
    }),
  );
  await page.goto("/properties/new");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption("11111111-1111-4111-8111-111111111111");
  await page.getByLabel("Jurisdiction").selectOption("england_wales");
  await page.getByLabel("Address line 1").fill("1 High Street");
  await page.getByLabel("Postcode", { exact: true }).fill("SW1A 1AA");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("It is owned by a limited company").click();
  await expect(page.getByText("Limited company tax reporting")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
