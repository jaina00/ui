import { expect, test, type Page } from "@playwright/test";

const workspaceId = "11111111-1111-4111-8111-111111111111";
const structureId = "22222222-2222-4222-8222-222222222222";
const versionId = "33333333-3333-4333-8333-333333333333";
const mortgageId = "44444444-4444-4444-8444-444444444444";
const propertyId = "55555555-5555-4555-8555-555555555555";
const structure = {
  id: structureId,
  name: "Family split",
  versionId,
  versionNumber: 1,
  assignedPropertyCount: 0,
  shares: [
    {
      propertyOwnerId: "owner-a",
      ownerDisplayName: "Alex Smith",
      ownerType: "individual",
      ownershipPercentage: null,
      incomeExpensePercentage: "100",
    },
  ],
};
const mortgage = {
  id: mortgageId,
  lender: "Example Bank",
  repaymentType: "interest_only",
  dealEndMonth: 6,
  dealEndYear: 2028,
  properties: [
    { id: propertyId, addressLine1: "10 High Street", postcode: "SW1A 1AA" },
  ],
};

async function account(page: Page) {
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
  await page.route("**/api/workspaces", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: workspaceId,
          name: "Family",
          role: "owner",
          createdAt: "2026-01-01",
        },
      ]),
    }),
  );
}

async function propertyDetails(page: Page) {
  await page.goto("/properties/new");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await page.getByLabel("Jurisdiction").selectOption("england_wales");
  await page.getByLabel("Address line 1").fill("1 High Street");
  await page.getByLabel(/^Postcode/).fill("SW1A 1AA");
  await page.getByRole("button", { name: "Continue" }).click();
}

test("registration submits a selected structure and existing shared mortgage", async ({
  page,
}) => {
  await account(page);
  await page.route("**/api/properties/ownership-structures", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([structure]),
    }),
  );
  await page.route("**/api/mortgages", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([mortgage]),
    }),
  );
  let submitted: Record<string, unknown> | null = null;
  await page.route("**/api/properties", (route) => {
    if (route.request().method() === "POST") {
      submitted = route.request().postDataJSON();
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ id: propertyId }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ properties: [], total: 0 }),
    });
  });
  await page.route(`**/api/properties/${propertyId}`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        property: {
          id: propertyId,
          location: "uk",
          jurisdiction: "england_wales",
          country: null,
          name: null,
          addressLine1: "1 High Street",
          addressLine2: null,
          townCity: "London",
          countyRegion: null,
          postcode: "SW1A 1AA",
          propertyType: "residential",
          tenure: null,
          createdAt: "2026-01-01",
        },
        currentOwnership: {
          id: "assignment-1",
          structureId,
          structureName: "Family split",
          versionId,
          effectiveFrom: "2021-04-21",
          effectiveTo: null,
          shares: structure.shares,
        },
        mortgages: [mortgage],
      }),
    }),
  );
  await propertyDetails(page);
  await page
    .getByRole("combobox", { name: /Ownership structure/ })
    .selectOption(versionId);
  await page.getByLabel(/Effective ownership start date/).fill("2021-04-21");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Yes").check();
  await page.getByLabel("Link to an existing mortgage").check();
  await page.getByRole("button", { name: /10 High Street/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Family split")).toBeVisible();
  await page.getByRole("button", { name: "Add property" }).click();
  await expect(page.getByText("Property added successfully.")).toBeVisible();
  await page.getByRole("tab", { name: "Ownership" }).click();
  await expect(
    page.getByRole("heading", { name: "Family split" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Alex Smith · 100% income and expenses/),
  ).toBeVisible();
  expect(submitted).toMatchObject({
    assignment: { versionId, effectiveFrom: "2021-04-21" },
    mortgage: { hasMortgage: true, existingMortgageId: mortgageId },
  });
  expect(submitted).not.toHaveProperty("allocation");
});

test("inline structure creation selects its returned version", async ({
  page,
}) => {
  await account(page);
  let structures: (typeof structure)[] = [];
  await page.route("**/api/properties/ownership-structures", (route) => {
    if (route.request().method() === "POST") {
      structures = [structure];
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(structure),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(structures),
    });
  });
  await page.route("**/api/properties/owners", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "owner-a",
          ownerType: "individual",
          firstName: "Alex",
          middleNames: null,
          lastName: "Smith",
          companyName: null,
          propertyCount: 0,
          isCurrentUser: true,
        },
      ]),
    }),
  );
  await page.route("**/api/mortgages", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "[]" }),
  );
  await propertyDetails(page);
  await page
    .getByRole("button", { name: "Create new ownership structure" })
    .click();
  await page
    .getByRole("textbox", { name: "Structure name" })
    .fill("Family split");
  await page.getByRole("button", { name: "Owner 1" }).click();
  await page.getByRole("button", { name: "Alex Smith, Individual" }).click();
  await page
    .getByRole("button", { name: "Create ownership structure" })
    .click();
  await expect(
    page.getByRole("combobox", { name: /Ownership structure/ }),
  ).toHaveValue(versionId);
  await page.getByLabel(/Effective ownership start date/).fill("2021-04-21");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Mortgage" })).toBeVisible();
  await page.getByLabel("Yes").check();
  const lenderInput = page.getByRole("textbox", { name: "Lender (Optional)" });
  await expect(lenderInput).toHaveAttribute("placeholder", "e.g. Halifax");
  await expect(lenderInput).not.toHaveAttribute("list");
  await lenderInput.fill("  Independent Lender  ");
  await page.getByLabel(/Mortgage type/).selectOption("interest_only");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Independent Lender")).toBeVisible();
});

test("mortgage pages show shared links and keep the property ownership visible", async ({
  page,
}) => {
  await account(page);
  let shared = {
    ...mortgage,
    properties: [
      mortgage.properties[0],
      {
        id: "another-property",
        addressLine1: "20 High Street",
        postcode: null,
      },
    ],
  };
  await page.route("**/api/mortgages", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        shared,
        {
          ...mortgage,
          id: "another-mortgage",
          lender: null,
          dealEndMonth: null,
          dealEndYear: null,
          properties: [shared.properties[1]],
        },
      ]),
    }),
  );
  await page.route(`**/api/mortgages/${mortgageId}`, (route) => {
    if (route.request().method() === "PUT") {
      shared = { ...shared, lender: route.request().postDataJSON().lender };
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(shared),
    });
  });
  await page.route("**/api/properties?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ properties: [], total: 0 }),
    }),
  );
  await page.goto("/properties/mortgages");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await expect(
    page.getByRole("link", { name: /10 High Street, SW1A 1AA/ }),
  ).toBeVisible();
  await expect(
    page.getByText("Manage mortgages across your properties."),
  ).toBeVisible();
  await expect(page.getByText("2 linked properties")).toBeVisible();
  await expect(page.getByText("Mortgaged properties")).toBeVisible();
  await expect(
    page.getByText("Total mortgages").locator("../..").getByText("2"),
  ).toBeVisible();
  await expect(
    page.getByText("Mortgaged properties").locator("../..").getByText("2"),
  ).toBeVisible();
  await expect(page.getByText("Lender not provided")).toBeVisible();
  await expect(page.getByText("Not provided", { exact: true })).toBeVisible();
  await expect(page.getByText("—")).toBeVisible();
  await page.getByRole("link", { name: /10 High Street, SW1A 1AA/ }).click();
  await expect(
    page.getByText(/Shared mortgage: changes to these details/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /20 High Street/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Edit mortgage" }).click();
  const lenderInput = page.getByRole("textbox", { name: "Lender (Optional)" });
  await expect(lenderInput).toHaveAttribute("placeholder", "e.g. Halifax");
  await expect(lenderInput).not.toHaveAttribute("list");
  await lenderInput.fill("  Updated Bank  ");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Lender: Updated Bank")).toBeVisible();
});

test("all properties shows and filters current structures with a focus tooltip", async ({
  page,
}) => {
  await account(page);
  const longName =
    "A very long ownership structure name for several family properties";
  await page.route("**/api/properties?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        total: 2,
        properties: [
          {
            id: propertyId,
            name: "Oak House",
            addressLine1: "1 Oak Street",
            townCity: "London",
            postcode: "SW1A 1AA",
            propertyType: "residential",
            currentOwnershipStructure: { id: structureId, name: longName },
          },
          {
            id: "another-property",
            name: "Pine House",
            addressLine1: "2 Pine Road",
            townCity: "London",
            postcode: "SW1A 1AB",
            propertyType: "commercial",
          },
        ],
      }),
    }),
  );
  await page.goto("/properties");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  const structureLink = page.getByRole("link", { name: longName });
  await expect(structureLink).toBeVisible();
  await expect(structureLink).toHaveCSS("text-overflow", "ellipsis");
  await structureLink.hover();
  await expect(page.getByRole("tooltip")).toContainText(longName);
  await page.mouse.move(0, 0);
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await structureLink.focus();
  await expect(page.getByRole("tooltip")).toContainText(longName);
  await page.getByRole("textbox", { name: "Search properties" }).focus();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.locator("div.overflow-x-auto").evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(structureLink).toBeInViewport();
  await expect(page.getByRole("cell", { name: "Not assigned" })).toBeVisible();
  await page
    .getByRole("combobox", { name: /Ownership structure/ })
    .selectOption(structureId);
  await expect(page.getByText("Oak House")).toBeVisible();
  await expect(page.getByText("Pine House")).toHaveCount(0);
});
