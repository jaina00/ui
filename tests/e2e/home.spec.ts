import { expect, test } from "@playwright/test";

test("the frontend foundation page loads", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "A clearer foundation for managing your portfolio.",
    }),
  ).toBeVisible();
});

test("a new user can configure MTD for Landlords before connecting HMRC", async ({
  page,
}) => {
  let configured = false;
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user-1",
        email: "landlord@example.test",
        display_name: "Alex Landlord",
      }),
    }),
  );
  await page.route("**/api/hmrc/enrolments", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        configured
          ? [
              {
                id: "enrolment-1",
                taxEntityId: "entity-1",
                displayName: "Alex Landlord",
                serviceType: "mtd_income_tax",
                configuredBusinessTypes: ["uk-property"],
                connected: false,
              },
            ]
          : [],
      ),
    }),
  );
  await page.route("**/api/hmrc/enrolments/*/obligations?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    }),
  );
  await page.route("**/hmrc-fake", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<h1>HMRC authorisation</h1>",
    }),
  );
  await page.route("**/api/enrolments/mtd-landlords/connect", async (route) => {
    const request = route.request().postDataJSON() as { nino: string };
    if (request.nino !== "AB123456C") {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          error: "invalid_nino",
          message: "Provide a valid NINO",
        }),
      });
      return;
    }

    configured = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "enrolment-1",
        status: "authorization_required",
        authorizationUrl: new URL(
          "/hmrc-fake",
          route.request().url(),
        ).toString(),
      }),
    });
  });

  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: "Welcome to RealBalance" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Coming soon" })).toHaveCount(
    4,
  );

  await page.getByRole("button", { name: "Set up" }).click();
  await page.getByLabel("National Insurance number").fill("invalid");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Connect to HMRC" }).click();
  await expect(
    page.getByText("Provide a valid NINO", { exact: true }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Welcome to RealBalance" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Set up" }).click();
  await expect(page.getByLabel("National Insurance number")).toHaveValue("");
  await page.getByLabel("National Insurance number").fill("ab123456c");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Connect to HMRC" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect to HMRC" }),
  ).toHaveAttribute("type", "button");
  await expect(
    page.getByText(
      "Connect your HMRC account to retrieve your rental income reporting deadlines and submit Making Tax Digital updates.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      "You will be redirected to HMRC's website to sign in and authorise RealBalance.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Go to dashboard" }),
  ).toHaveCount(0);

  await page.getByRole("button", { name: "Connect to HMRC" }).click();
  await expect(page).toHaveURL(/\/hmrc-fake$/);
  await expect(
    page.getByRole("heading", { name: "HMRC authorisation" }),
  ).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Welcome to RealBalance" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "MTD for Landlords" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Connect to HMRC" }),
  ).toBeVisible();
});
