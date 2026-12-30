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
  await page.route(
    `**/api/properties/${propertyId}/ownership-assignments`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            id: "assignment-1",
            propertyId,
            structureId,
            structureName: "Family split",
            versionId,
            effectiveFrom: "2021-04-21",
            effectiveTo: null,
            shares: structure.shares,
          },
        ]),
      }),
  );
  await page.route(
    `**/api/properties/${propertyId}/ownership-corrections`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "[]",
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
  const ownership = page
    .getByRole("heading", { name: "Current ownership" })
    .locator("..");
  await expect(ownership.getByText("Family split")).toBeVisible();
  await expect(ownership.getByText("Alex Smith")).toBeVisible();
  await expect(ownership.getByText("100%")).toBeVisible();
  expect(submitted).toMatchObject({
    assignment: { versionId, effectiveFrom: "2021-04-21" },
    mortgage: { hasMortgage: true, existingMortgageId: mortgageId },
  });
  expect(submitted).not.toHaveProperty("allocation");
});

test("a second property registration starts with a fresh wizard and retry key", async ({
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
  let firstRegistrationKey = "";
  await page.route("**/api/properties", (route) => {
    if (route.request().method() === "POST") {
      firstRegistrationKey = route.request().postDataJSON().registrationKey;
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
        currentOwnership: null,
        mortgages: [],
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
  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  await page.getByRole("button", { name: "Add property" }).click();
  await expect(page.getByText("Property added successfully.")).toBeVisible();
  expect(firstRegistrationKey).toBeTruthy();
  const draftKey = `property-registration-draft:${workspaceId}`;
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), draftKey),
  ).toBeNull();

  await page.getByRole("link", { name: "Property portfolio" }).click();
  await page.getByRole("link", { name: "Add property" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Property details" }),
  ).toBeVisible();
  await expect(page.getByLabel("Address line 1")).toHaveValue("");
  await expect(page.getByLabel(/^Postcode/)).toHaveValue("");
  await expect(page.getByLabel("Jurisdiction")).toHaveValue("");

  await page.getByLabel("Jurisdiction").selectOption("england_wales");
  await page.getByLabel("Address line 1").fill("2 High Street");
  await page.getByLabel(/^Postcode/).fill("SW1A 1AB");
  await expect
    .poll(() =>
      page.evaluate(
        (key) =>
          JSON.parse(sessionStorage.getItem(key) || "null")?.input?.details
            ?.addressLine1 ?? null,
        draftKey,
      ),
    )
    .toBe("2 High Street");
  const nextDraft = await page.evaluate(
    (key) => JSON.parse(sessionStorage.getItem(key) || "null"),
    draftKey,
  );
  expect(nextDraft.input.registrationKey).not.toBe(firstRegistrationKey);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("combobox", { name: /Ownership structure/ }),
  ).toHaveValue("");
  await expect(page.getByLabel(/Effective ownership start date/)).toHaveValue(
    "",
  );
  await page
    .getByRole("combobox", { name: /Ownership structure/ })
    .selectOption(versionId);
  await page.getByLabel(/Effective ownership start date/).fill("2021-04-21");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByLabel("Yes")).not.toBeChecked();
  await expect(page.getByRole("radio", { name: "No" })).not.toBeChecked();
  await page.getByLabel("Yes").check();
  await expect(page.getByLabel("Add a new mortgage")).toBeChecked();
  await expect(
    page.getByRole("textbox", { name: "Lender (Optional)" }),
  ).toHaveValue("");

  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Property portfolio" }),
  ).toBeVisible();
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), draftKey),
  ).toBeNull();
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
}, testInfo) => {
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
      body: JSON.stringify({
        properties: [
          {
            id: "available-property",
            addressLine1: "30 New Street",
            postcode: "SW1A 1AC",
          },
        ],
        total: 1,
      }),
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
  const propertySelect = page.getByRole("combobox", {
    name: "Property to link",
  });
  const linkButton = page.getByRole("button", { name: "Link property" });
  await expect(linkButton).toBeDisabled();
  const selectBox = await propertySelect.boundingBox();
  const disabledBox = await linkButton.boundingBox();
  expect(selectBox?.height).toBe(40);
  expect(disabledBox?.height).toBe(selectBox?.height);
  expect(disabledBox?.y).toBe(selectBox?.y);
  await expect(propertySelect).toHaveCSS("font-size", "14px");
  await expect(linkButton).toHaveCSS("font-size", "14px");
  expect(
    await propertySelect.evaluate(
      (element) => getComputedStyle(element).borderRadius,
    ),
  ).toBe(
    await linkButton.evaluate(
      (element) => getComputedStyle(element).borderRadius,
    ),
  );
  await propertySelect.selectOption("available-property");
  await expect(linkButton).toBeEnabled();
  const enabledBox = await linkButton.boundingBox();
  expect(enabledBox?.height).toBe(disabledBox?.height);
  expect(enabledBox?.y).toBe(selectBox?.y);
  await page.screenshot({
    path: testInfo.outputPath("mortgage-link-controls-desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(propertySelect).toHaveCSS("font-size", "16px");
  await expect(linkButton).toHaveCSS("font-size", "16px");
  expect((await propertySelect.boundingBox())?.height).toBe(
    (await linkButton.boundingBox())?.height,
  );
  await page.screenshot({
    path: testInfo.outputPath("mortgage-link-controls-mobile.png"),
    fullPage: true,
  });
});

test("all properties shows and filters current structures with a focus tooltip", async ({
  page,
}, testInfo) => {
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
  const filters = [
    page.getByPlaceholder("Name, address or postcode"),
    page.getByRole("combobox", { name: "Property type" }),
    page.getByRole("combobox", { name: "Ownership structure" }),
    page.getByRole("button", { name: "Address" }),
  ];
  const filterBoxes = await Promise.all(
    filters.map((filter) => filter.boundingBox()),
  );
  expect(filterBoxes.map((box) => box?.height)).toEqual([40, 40, 40, 40]);
  expect(new Set(filterBoxes.map((box) => box?.y)).size).toBe(1);
  const structureLink = page.getByRole("link", { name: longName });
  await expect(structureLink).toBeVisible();
  await expect(structureLink).toHaveCSS("text-overflow", "ellipsis");
  await expect
    .poll(() =>
      structureLink.evaluate(
        (element) => element.scrollWidth > element.clientWidth,
      ),
    )
    .toBe(true);
  await page.screenshot({
    path: testInfo.outputPath("all-properties-desktop.png"),
    fullPage: true,
  });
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
  await page.screenshot({
    path: testInfo.outputPath("all-properties-mobile.png"),
    fullPage: true,
  });
  await expect(page.getByRole("cell", { name: "Not assigned" })).toBeVisible();
  await page
    .getByRole("combobox", { name: /Ownership structure/ })
    .selectOption(structureId);
  await expect(page.getByText("Oak House")).toBeVisible();
  await expect(page.getByText("Pine House")).toHaveCount(0);
  await structureLink.click();
  await expect(page).toHaveURL(`/properties/ownership/${structureId}`);
});
