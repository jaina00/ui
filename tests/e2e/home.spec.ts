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
  await page.route("**/api/workspaces", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "[]",
    }),
  );
  let connected = false;
  let refreshCount = 0;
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
        first_name: "Alex",
        middle_names: null,
        last_name: "Smith",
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
                managementConfigured: selected.length > 0,
                obligationSyncStatus:
                  selected.length > 0 ? "succeeded" : "pending",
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
    `**/api/hmrc/enrolments/${enrolmentId}/obligations**`,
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
  await page.route(
    `**/api/hmrc/enrolments/${enrolmentId}/refresh`,
    async (route) => {
      refreshCount += 1;
      await new Promise((resolve) => setTimeout(resolve, 250));
      await route.fulfill({ status: 204 });
    },
  );
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Tax" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(
    page.getByRole("link", { name: "MTD for Income Tax" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Choose a tax service" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Set up" }).click();
  await page.getByLabel("National Insurance number").fill("ab123456c");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Connect to HMRC" }).click();
  await expect(page.getByText("We're getting things ready")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Manage businesses" }),
  ).toBeVisible();
  await expect(page.getByText("Tax year")).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.reload();
  expect(refreshCount).toBe(1);
  await page.setViewportSize({ width: 390, height: 844 });
  const checkbox = page.getByRole("checkbox", { name: /Alpha Studio/ });
  await expect(page.getByText("Tax year")).toHaveCount(0);
  await expect(checkbox).not.toBeChecked();
  const reviewButton = page.getByRole("button", { name: "Review selection" });
  await expect(reviewButton).toBeDisabled();
  await page
    .getByRole("button", { name: "HMRC business ID for Alpha Studio" })
    .click();
  await expect(page.getByText("HMRC-1")).toBeVisible();
  await expect(checkbox).not.toBeChecked();
  await page.getByRole("button", { name: "Close business details" }).click();
  await checkbox.check();
  await expect(page.getByText("1 of 1 business selected")).toBeVisible();
  await reviewButton.click();
  await expect(
    page.getByRole("heading", { name: "Review your businesses" }),
  ).toBeVisible();
  await expect(page.getByText("Tax year")).toHaveCount(0);
  await page.getByRole("button", { name: "Confirm selection" }).click();
  await expect(
    page.getByRole("heading", { name: "Managed businesses" }),
  ).toBeVisible();
  await expect(page.getByText("Tax year")).toHaveCount(0);
  expect(selected).toEqual([businessId]);

  const idButton = page.getByRole("button", {
    name: "HMRC business ID for Alpha Studio",
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await expect(page.getByText("HMRC-1")).toHaveCount(0);
  await idButton.click();
  await expect(page.getByText("HMRC-1")).toBeVisible();
  await page.getByRole("button", { name: "Copy ID" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "HMRC-1",
  );
  await page.getByRole("button", { name: "Close business details" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await idButton.click();
  await expect(page.getByText("HMRC-1")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("HMRC-1")).toHaveCount(0);
  await idButton.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("HMRC-1")).toBeVisible();
});
