import { expect, test } from "@playwright/test";

test("the frontend foundation page loads", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "A clearer foundation for managing your portfolio.",
    }),
  ).toBeVisible();
});

test("Income Tax onboarding resumes at business selection after HMRC authorisation", async ({
  page,
}) => {
  let connected = false;
  let selected: string[] = [];
  const enrolmentId = "11111111-1111-4111-8111-111111111111";
  const businessId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user-1",
        email: "income@example.test",
        display_name: "Alex",
      }),
    }),
  );
  await page.route("**/api/hmrc/enrolments", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        connected
          ? [
              {
                id: enrolmentId,
                taxEntityId: "entity-1",
                displayName: "Alex",
                serviceType: "mtd_income_tax",
                businessDiscoveryStatus: "succeeded",
                managementConfigured: selected.length > 0,
                obligationSyncStatus:
                  selected.length > 0 ? "succeeded" : "pending",
                legacyBusinessTypes: [],
                connected: true,
              },
            ]
          : [],
      ),
    }),
  );
  await page.route(
    `**/api/hmrc/enrolments/${enrolmentId}/businesses`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            id: businessId,
            businessId: "HMRC-1",
            businessType: "self-employment",
            businessName: "Alpha Studio",
            tradingName: "Alpha Studio",
            managed: selected.includes(businessId),
          },
        ]),
      }),
  );
  await page.route(
    `**/api/hmrc/enrolments/${enrolmentId}/obligations?*`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "[]",
      }),
  );
  await page.route(
    "**/api/enrolments/mtd-income-tax/connect",
    async (route) => {
      expect(route.request().postDataJSON()).toEqual({ nino: "AB123456C" });
      connected = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: enrolmentId, status: "connected" }),
      });
    },
  );
  await page.route(
    `**/api/hmrc/enrolments/${enrolmentId}/managed-businesses`,
    async (route) => {
      selected = (route.request().postDataJSON() as { businessIds: string[] })
        .businessIds;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "synced" }),
      });
    },
  );
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Choose a tax service" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Set up" }).click();
  await page.getByLabel("National Insurance number").fill("ab123456c");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Connect to HMRC" }).click();
  await expect(
    page.getByRole("heading", { name: "Choose businesses to manage" }),
  ).toBeVisible();
  await page.reload();
  const checkbox = page.getByRole("checkbox", { name: /Alpha Studio/ });
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await page.getByRole("button", { name: "Review selection" }).click();
  await page.getByRole("button", { name: "Confirm selection" }).click();
  await expect(
    page.getByRole("heading", { name: "Managed businesses" }),
  ).toBeVisible();
  expect(selected).toEqual([businessId]);
});
