import { expect, test } from "@playwright/test";

const workspaceId = "11111111-1111-4111-8111-111111111111";
const propertyId = "22222222-2222-4222-8222-222222222222";
const assignmentId = "33333333-3333-4333-8333-333333333333";
const firstVersion = "44444444-4444-4444-8444-444444444444";
const secondVersion = "55555555-5555-4555-8555-555555555555";
const shares = [
  {
    propertyOwnerId: "a",
    ownerDisplayName: "Alice Brown",
    ownerType: "individual",
    ownershipPercentage: "20",
    incomeExpensePercentage: "20",
  },
  {
    propertyOwnerId: "b",
    ownerDisplayName: "Bob Jones",
    ownerType: "individual",
    ownershipPercentage: "80",
    incomeExpensePercentage: "80",
  },
];
const assignment = {
  id: assignmentId,
  propertyId,
  structureId: "first",
  structureName: "Family ownership",
  versionId: firstVersion,
  versionNumber: 1,
  effectiveFrom: "2021-04-21",
  effectiveTo: null,
  shares: [
    {
      propertyOwnerId: "a",
      ownerDisplayName: "Alice Brown",
      ownerType: "individual",
      ownershipPercentage: "100",
      incomeExpensePercentage: "100",
    },
  ],
};

test("change and correct property ownership with review and history", async ({
  page,
}, testInfo) => {
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user",
        email: "alice@example.test",
        first_name: "Alice",
        middle_names: null,
        last_name: "Brown",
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
          name: "Family flat",
          addressLine1: "1 High Street",
          addressLine2: null,
          townCity: "London",
          countyRegion: null,
          postcode: "SW1A 1AA",
          propertyType: "residential",
          tenure: "freehold",
          createdAt: "2021-04-21",
        },
        currentOwnership: assignment,
        mortgages: [],
      }),
    }),
  );
  await page.route(
    `**/api/properties/${propertyId}/ownership-assignments`,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([assignment]),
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
  await page.route(
    `**/api/properties/${propertyId}/ownership-assignments/${assignmentId}`,
    (route) => route.fulfill({ status: 204 }),
  );
  await page.route("**/api/properties/ownership-structures", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "first",
          name: "Family ownership",
          versionId: firstVersion,
          assignedPropertyCount: 1,
          shares: assignment.shares,
        },
        {
          id: "second",
          name: "New split",
          versionId: secondVersion,
          assignedPropertyCount: 0,
          shares,
        },
      ]),
    }),
  );
  await page.route("**/api/properties/ownership-assignments", (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.goto(`/properties/${propertyId}`);
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await page.getByRole("tab", { name: "Ownership" }).click();
  await expect(
    page.getByRole("heading", { name: "Ownership history" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("ownership-history.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Change ownership" }).click();
  await page
    .getByRole("combobox", { name: /Ownership structure/ })
    .selectOption(secondVersion);
  await page.getByLabel(/Effective date/).fill("2027-02-01");
  await page.getByRole("button", { name: "Review ownership" }).click();
  await expect(page.getByText("Proposed ownership")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("ownership-change-review.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Back" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page
    .getByRole("button", { name: /Actions for Family ownership/ })
    .click();
  await page.getByRole("button", { name: "Correct ownership" }).click();
  await page
    .getByRole("combobox", { name: /Ownership structure/ })
    .selectOption(secondVersion);
  await page.getByRole("button", { name: "Review ownership" }).click();
  await expect(page.getByText("Recorded ownership")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("ownership-correction-review.png"),
    fullPage: true,
  });
});

test("edits a structure version and applies it only to selected properties", async ({
  page,
}, testInfo) => {
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user",
        email: "alice@example.test",
        first_name: "Alice",
        middle_names: null,
        last_name: "Brown",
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
  await page.route("**/api/properties/ownership-structures/first", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "first",
        name: "Family ownership",
        versionId: secondVersion,
        assignedPropertyCount: 1,
        shares: [{ ...assignment.shares[0], ownershipPercentage: null }],
        associatedProperties: [
          {
            propertyId,
            addressLine1: "1 High Street",
            addressLine2: null,
            townCity: "London",
            postcode: "SW1A 1AA",
            effectiveFrom: "2014-12-01",
            versionId: firstVersion,
            shares: [
              {
                ...assignment.shares[0],
                ownershipPercentage: null,
                incomeExpensePercentage: "50",
              },
              {
                ...shares[1],
                ownershipPercentage: null,
                incomeExpensePercentage: "50",
              },
            ],
          },
        ],
      }),
    }),
  );
  await page.route("**/api/properties/owners", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "a",
          firstName: "Alice",
          middleNames: null,
          lastName: "Brown",
          companyName: null,
          ownerType: "individual",
          propertyCount: 1,
        },
        {
          id: "b",
          firstName: "Bob",
          middleNames: null,
          lastName: "Jones",
          companyName: null,
          ownerType: "individual",
          propertyCount: 0,
        },
      ]),
    }),
  );
  await page.route("**/api/properties?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        total: 1,
        properties: [
          {
            id: propertyId,
            addressLine1: "1 High Street",
            postcode: "SW1A 1AA",
            currentOwnershipStructure: {
              id: "first",
              name: "Family ownership",
            },
          },
        ],
      }),
    }),
  );
  let versionRequest: unknown = null;
  await page.route(
    "**/api/properties/ownership-structures/first/versions",
    (route) => {
      versionRequest = route.request().postDataJSON();
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ id: "new-version" }),
      });
    },
  );
  await page.goto("/properties/ownership/first");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await expect(
    page.getByRole("heading", { name: "Associated properties" }),
  ).toBeVisible();
  await expect(page.getByText("Effective from 1 December 2014")).toBeVisible();
  await expect(page.getByText("Shares applied to this property")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /1 High Street/ }),
  ).toHaveAttribute("href", `/properties/${propertyId}`);
  await page.screenshot({
    path: testInfo.outputPath("ownership-associated-properties.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Edit ownership structure" }).click();
  await expect(
    page.getByRole("button", { name: "Save ownership changes" }),
  ).toBeDisabled();
  await page
    .getByRole("textbox", { name: "Structure name" })
    .fill("Revised family ownership");
  await page.getByRole("button", { name: "Split with another owner" }).click();
  await page.getByRole("button", { name: "Owner 2", exact: true }).click();
  await page
    .getByRole("button", { name: /Bob Jones/ })
    .last()
    .click();
  await page
    .getByRole("spinbutton", { name: "Income and expense percentage 1" })
    .fill("50");
  await page
    .getByRole("spinbutton", { name: "Income and expense percentage 2" })
    .fill("50");
  await expect(
    page.getByText("Select the properties that should use these changes."),
  ).toBeVisible();
  await expect(page.getByLabel(/1 High Street/)).not.toBeChecked();
  await page.getByLabel(/1 High Street/).check();
  await page.getByLabel(/Effective date/).fill("2027-03-01");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({
    path: testInfo.outputPath("ownership-edit-structure.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Save ownership changes" }).click();
  await expect
    .poll(() => versionRequest)
    .toEqual({
      name: "Revised family ownership",
      shares: [
        {
          ownerId: "a",
          ownershipPercentage: null,
          incomeExpensePercentage: "50",
        },
        {
          ownerId: "b",
          ownershipPercentage: null,
          incomeExpensePercentage: "50",
        },
      ],
      apply: { propertyIds: [propertyId], effectiveFrom: "2027-03-01" },
    });
});
