import { expect, test, type Page } from "@playwright/test";

async function capture(page: Page, path: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path, fullPage: true });
}

const backend = process.env.LIVE_PROPERTY_BACKEND_URL;
test.skip(!backend, "Requires an isolated running property backend");

test("registers a property through the frontend against the live backend", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const email = `property-live-${Date.now()}@example.test`;
  const password = "TestPassword123!";
  const origin = "http://localhost:3001";
  const registration = await context.request.post(
    `${backend}/api/auth/register`,
    {
      headers: { Origin: origin },
      data: { email, password, first_name: "Agent", last_name: "User" },
    },
  );
  expect(registration.status()).toBe(201);
  const login = await context.request.post(`${backend}/api/auth/login`, {
    headers: { Origin: origin },
    data: { email, password },
  });
  expect(login.status()).toBe(200);
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({
      url: `${backend}${url.pathname}${url.search}`,
      headers: { ...route.request().headers(), origin },
    });
    await route.fulfill({ response });
  });
  await page.goto("/properties/new");
  const workspaces = await context.request.get(`${backend}/api/workspaces`, {
    headers: { Origin: origin },
  });
  expect(workspaces.status()).toBe(200);
  const [{ id: workspaceId }] = (await workspaces.json()) as { id: string }[];
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await page.getByLabel("Jurisdiction").selectOption("england_wales");
  await page.getByLabel("Address line 1").fill("1 High Street");
  await page.getByLabel("Town or city").fill("London");
  await page.getByLabel("Postcode", { exact: true }).fill("SW1A 1AA");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("I own it personally").click();
  await page.getByRole("link", { name: "Set up your owner identity" }).click();
  await page.getByLabel("First name").fill("Alex");
  await page.getByLabel("Last name").fill("Smith");
  await page.getByRole("button", { name: "Save owner" }).click();
  await expect(
    page.getByRole("heading", { name: "Add property" }),
  ).toBeVisible();
  await expect(page.getByText("I own it personally")).toBeVisible();
  await page.getByLabel("Ownership start date").fill("2021-04-21");
  await capture(page, "artifacts/property-personal-ownership.png");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("No", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Personally owned")).toBeVisible();
  await capture(page, "artifacts/property-simplified-review.png");
  await page.getByRole("button", { name: "Add property" }).last().click();
  await expect(page.getByText("Property added successfully.")).toBeVisible();
  await page.getByRole("tab", { name: "Ownership" }).click();
  await expect(page.getByText("Income and expense allocation")).toBeVisible();
  await expect(page.getByText("Alex Smith · 100%")).toBeVisible();

  await page.goto("/properties/owners");
  await expect(page.getByRole("heading", { name: "Owners" })).toBeVisible();
  await capture(page, "artifacts/property-owners-management.png");
  await page.getByRole("link", { name: "Add owner" }).first().click();
  await capture(page, "artifacts/property-add-individual-owner.png");
  await page.getByLabel("First name").fill("Jamie");
  await page.getByLabel("Last name").fill("Smith");
  await page.getByRole("button", { name: "Save owner" }).click();
  await expect(
    page.getByRole("heading", { name: "Jamie Smith" }),
  ).toBeVisible();
  await page.goto("/properties/owners/new");
  await page.getByLabel("Owner type").selectOption("company");
  await capture(page, "artifacts/property-add-company-owner.png");
  await page.getByLabel("Company name").fill("Example Properties Ltd");
  await page.getByRole("button", { name: "Save owner" }).click();
  await expect(
    page.getByRole("heading", { name: "Example Properties Ltd" }),
  ).toBeVisible();
  await page.goto("/properties/owners/new");
  await page.getByLabel("First name").fill("Morgan");
  await page.getByLabel("Last name").fill("Jones");
  await page.getByRole("button", { name: "Save owner" }).click();
  await expect(
    page.getByRole("heading", { name: "Morgan Jones" }),
  ).toBeVisible();

  await page.goto("/properties/new");
  await page.getByLabel("Jurisdiction").selectOption("england_wales");
  await page.getByLabel("Address line 1").fill("2 High Street");
  await page.getByLabel("Postcode", { exact: true }).fill("SW1A 1AA");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("I own it jointly").click();
  await page.getByLabel("Owner 2").selectOption({ label: "Jamie Smith" });
  await page.getByLabel("Allocation start date").fill("2021-04-21");
  await capture(page, "artifacts/property-joint-equal.png");
  await page.getByLabel("Share (%)").first().fill("20");
  await expect(page.getByLabel("Share (%)").last()).toHaveValue("80");
  await capture(page, "artifacts/property-joint-unequal.png");
  await page.getByRole("button", { name: "Split with another owner" }).click();
  await page
    .getByLabel("Owner 3", { exact: true })
    .selectOption({ label: "Morgan Jones" });
  await page.getByLabel("Share (%)").nth(1).fill("40");
  await page.getByLabel("Share (%)").nth(2).fill("40");
  await capture(page, "artifacts/property-joint-multiple.png");

  await page.getByText("It is owned by a limited company").click();
  await expect(page.getByText("Limited company tax reporting")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Company", exact: true })
    .selectOption({ label: "Example Properties Ltd" });
  await page.getByLabel("Ownership start date").fill("2021-04-21");
  await capture(page, "artifacts/property-limited-company-ownership.png");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("No", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Limited company", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add property" }).last().click();
  await expect(page.getByText("Property added successfully.")).toBeVisible();
});
