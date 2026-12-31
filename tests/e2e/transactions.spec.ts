import { expect, test } from "@playwright/test";

const workspaceId = "11111111-1111-4111-8111-111111111111";
const propertyId = "22222222-2222-4222-8222-222222222222";
const categoryId = "33333333-3333-4333-8333-333333333333";
const transactionId = "44444444-4444-4444-8444-444444444444";

async function mockSession(page: import("@playwright/test").Page) {
  await page.addInitScript((id) => {
    sessionStorage.setItem("realbalance-workspace:user-owner", id);
    sessionStorage.setItem("realbalance-active-workspace-id", id);
  }, workspaceId);
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user-owner",
        email: "alex@example.test",
        first_name: "Alex",
        middle_names: null,
        last_name: "Owner",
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
          name: "Example workspace",
          role: "owner",
          createdAt: "2026-01-01T00:00:00Z",
        },
      ]),
    }),
  );
  await page.route("**/api/properties?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        properties: [
          {
            id: propertyId,
            addressLine1: "1 High Street",
            postcode: "SW1A 1AA",
          },
        ],
        total: 1,
      }),
    }),
  );
  await page.route("**/api/transaction-categories", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "parent",
          code: "maintenance",
          name: "Maintenance",
          parentId: null,
          transactionType: "expense",
          classification: null,
          displayOrder: 10,
          isActive: true,
        },
        {
          id: categoryId,
          code: "repairs",
          name: "Repairs",
          parentId: "parent",
          transactionType: "expense",
          classification: "revenue_expense",
          displayOrder: 10,
          isActive: true,
        },
        ...[
          [
            "mortgage_finance",
            "Mortgage & finance",
            "mortgage_interest",
            "Mortgage interest",
          ],
          [
            "insurance",
            "Insurance",
            "landlord_insurance",
            "Landlord insurance",
          ],
          [
            "professional_fees",
            "Professional fees",
            "letting_agent_fees",
            "Letting agent fees",
          ],
          [
            "bills_utilities",
            "Bills & utilities",
            "service_charges",
            "Service charges",
          ],
        ].flatMap(([parentCode, parentName, leafCode, leafName]) => [
          {
            id: parentCode,
            code: parentCode,
            name: parentName,
            parentId: null,
            transactionType: "expense",
            classification: null,
            displayOrder: 20,
            isActive: true,
          },
          {
            id: leafCode,
            code: leafCode,
            name: leafName,
            parentId: parentCode,
            transactionType: "expense",
            classification: "revenue_expense",
            displayOrder: 10,
            isActive: true,
          },
        ]),
        {
          id: "cleaning",
          code: "cleaning",
          name: "Cleaning",
          parentId: "parent",
          transactionType: "expense",
          classification: "revenue_expense",
          displayOrder: 20,
          isActive: true,
        },
        {
          id: "rental_income",
          code: "rental_income",
          name: "Rental income",
          parentId: null,
          transactionType: "income",
          classification: null,
          displayOrder: 10,
          isActive: true,
        },
        {
          id: "rent",
          code: "rent",
          name: "Rent",
          parentId: "rental_income",
          transactionType: "income",
          classification: "income",
          displayOrder: 10,
          isActive: true,
        },
        {
          id: "furniture_appliances",
          code: "furniture_appliances",
          name: "Furniture & appliances",
          parentId: null,
          transactionType: "expense",
          classification: null,
          displayOrder: 80,
          isActive: true,
        },
        {
          id: "replacement_appliances",
          code: "replacement_appliances",
          name: "Replacement appliances",
          parentId: "furniture_appliances",
          transactionType: "expense",
          classification: "revenue_expense",
          displayOrder: 10,
          isActive: true,
        },
        {
          id: "services_staffing",
          code: "services_staffing",
          name: "Services & staffing",
          parentId: null,
          transactionType: "expense",
          classification: null,
          displayOrder: 90,
          isActive: true,
        },
        {
          id: "wages_salaries",
          code: "wages_salaries",
          name: "Wages and salaries",
          parentId: "services_staffing",
          transactionType: "expense",
          classification: "revenue_expense",
          displayOrder: 10,
          isActive: true,
        },
      ]),
    }),
  );
}

const record = {
  id: transactionId,
  transactionType: "expense",
  transactionDate: "2026-12-15",
  amount: "100.01",
  supplierOrPayer: "Hardware shop",
  description: "Repairs",
  vatAmount: null,
  allocatedAmount: "100.01",
  allocationStatus: "fully_allocated",
  allocations: [
    {
      id: "allocation",
      allocationType: "property",
      propertyId,
      propertyAddress: "1 High Street",
      categoryId,
      categoryCode: "repairs",
      categoryName: "Repairs",
      categoryParentCode: "maintenance",
      categoryParentName: "Maintenance",
      amount: "100.01",
    },
  ],
  createdAt: "2026-12-15T00:00:00Z",
  updatedAt: "2026-12-15T00:00:00Z",
};

test("transaction list and manual entry render and validate", async ({
  page,
}, testInfo) => {
  await mockSession(page);
  let created: unknown;
  let deleted = false;
  await page.route("**/api/transactions?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        transactions: [record],
        total: 1,
        page: 1,
        pageSize: 20,
        summary: {
          totalIncome: "0",
          totalExpenses: "100.01",
          netCashFlow: "-100.01",
          needsReviewCount: 0,
        },
      }),
    }),
  );
  await page.route("**/api/transactions", async (route) => {
    created = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id: transactionId }),
    });
  });
  await page.route(`**/api/transactions/${transactionId}`, (route) => {
    if (route.request().method() === "DELETE") {
      deleted = true;
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(record),
    });
  });
  await page.goto("/transactions");
  await expect(
    page.getByRole("heading", { name: "Transactions", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Hardware shop")).toBeVisible();
  await expect(page.getByRole("cell", { name: "−£100.01" })).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Maintenance Repairs" }).locator("span"),
  ).toHaveCSS("background-color", "rgb(220, 232, 245)");
  await page.screenshot({
    path: testInfo.outputPath("transactions-list.png"),
    fullPage: true,
  });
  await page.getByRole("link", { name: "Add transaction" }).click();
  await expect(
    page.getByRole("heading", { name: "Add transaction" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add transaction" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("group", { name: "Common categories" }).getByRole("button"),
  ).toHaveCount(6);
  await page.screenshot({
    path: testInfo.outputPath("expense-common-categories.png"),
    fullPage: true,
  });
  await page.getByRole("radio", { name: "Income" }).check();
  await expect(
    page
      .getByRole("group", { name: "Common categories" })
      .getByRole("button", { name: "Rent" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("income-common-categories.png"),
    fullPage: true,
  });
  await page.getByRole("radio", { name: "Expense" }).check();
  const amountField = page.locator("#amount");
  await amountField.fill("abc");
  await amountField.press("Tab");
  await expect(
    page.getByText(
      "Enter an amount greater than zero with up to two decimal places.",
    ),
  ).toBeVisible();
  await amountField.fill("100.01");
  await expect(
    page.getByText(
      "Enter an amount greater than zero with up to two decimal places.",
    ),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Transaction date" })
    .fill("2026-12-15");
  await page
    .getByRole("combobox", { name: "Property" })
    .selectOption(propertyId);
  const categoryGroup = page.locator("fieldset").nth(1);
  const categorySearch = page.getByRole("textbox", {
    name: "Search categories",
  });
  const maintenanceButton = page.getByRole("button", { name: "Maintenance" });
  const groupShadow = await categoryGroup.evaluate(
    (element) => getComputedStyle(element).boxShadow,
  );
  const searchBorder = await categorySearch.evaluate(
    (element) => getComputedStyle(element).borderColor,
  );
  const buttonBorder = await maintenanceButton.evaluate(
    (element) => getComputedStyle(element).borderColor,
  );
  await categorySearch.focus();
  await page
    .getByRole("textbox", { name: "Supplier or payer (optional)" })
    .focus();
  await expect(page.getByText("Choose a category.")).toBeVisible();
  await expect(categoryGroup).toHaveCSS("box-shadow", groupShadow);
  await expect(categorySearch).toHaveCSS("border-color", searchBorder);
  await expect(maintenanceButton).toHaveCSS("border-color", buttonBorder);
  await page.screenshot({
    path: testInfo.outputPath("category-validation.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Furniture & appliances" }).click();
  await expect(
    page.getByRole("button", { name: "Furniture & appliances" }),
  ).toHaveCSS("background-color", "rgb(235, 221, 240)");
  await expect(
    page
      .getByLabel("Subcategories")
      .getByRole("button", { name: "Replacement appliances" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("furniture-categories.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Services & staffing" }).click();
  await expect(
    page.getByRole("button", { name: "Services & staffing" }),
  ).toHaveCSS("background-color", "rgb(228, 232, 214)");
  await expect(
    page
      .getByLabel("Subcategories")
      .getByRole("button", { name: "Wages and salaries" }),
  ).toBeVisible();
  await maintenanceButton.click();
  const subcategoryPanel = page.getByLabel("Subcategories");
  const repairsButton = subcategoryPanel.getByRole("button", {
    name: "Repairs",
  });
  await expect(subcategoryPanel).toHaveAttribute(
    "style",
    /color-mix\(in srgb, var\(--category-maintenance-bg\) 25%, var\(--card\) 75%\)/,
  );
  expect(
    await subcategoryPanel.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
  ).not.toBe(
    await repairsButton.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
  );
  await page.screenshot({
    path: testInfo.outputPath("subcategory-panel.png"),
    fullPage: true,
  });
  await repairsButton.click();
  await expect(page.getByText("Choose a category.")).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Supplier or payer (optional)" })
    .fill(" Hardware shop ");
  await expect(
    page.getByRole("button", { name: "Add transaction" }),
  ).toBeEnabled();
  await page.screenshot({
    path: testInfo.outputPath("transaction-form.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(
    page.getByRole("heading", { name: "Transaction", exact: true }),
  ).toBeVisible();
  expect(created).toMatchObject({
    transactionType: "expense",
    amount: "100.01",
    supplierOrPayer: "Hardware shop",
    allocations: [
      { allocationType: "property", propertyId, categoryId, amount: "100.01" },
    ],
  });
  await page.goto("/transactions");
  await page.getByRole("button", { name: "Transaction actions" }).click();
  await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirmation = page.getByRole("dialog", {
    name: "Delete transaction?",
  });
  await expect(confirmation).toBeVisible();
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  expect(deleted).toBe(false);
  await page.getByRole("button", { name: "Transaction actions" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await confirmation
    .getByRole("button", { name: "Delete", exact: true })
    .click();
  await expect(confirmation).toHaveCount(0);
  expect(deleted).toBe(true);
});

test("split expense keeps its draft, excludes personal fields, and edits allocations", async ({
  page,
}, testInfo) => {
  await mockSession(page);
  let created: unknown;
  let updated: unknown;
  const mixedRecord = {
    ...record,
    amount: "150.00",
    allocatedAmount: "150.00",
    allocations: [
      { ...record.allocations[0], amount: "100.00" },
      {
        id: "personal-allocation",
        allocationType: "personal",
        propertyId: null,
        propertyAddress: null,
        categoryId: null,
        categoryCode: null,
        categoryName: null,
        categoryParentCode: null,
        categoryParentName: null,
        amount: "50.00",
      },
    ],
  };
  await page.route("**/api/transactions", (route) => {
    created = route.request().postDataJSON();
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id: transactionId }),
    });
  });
  await page.route(`**/api/transactions/${transactionId}`, (route) => {
    if (route.request().method() === "PUT") {
      updated = route.request().postDataJSON();
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(mixedRecord),
    });
  });
  await page.goto("/transactions/new");
  await page.locator("#amount").fill("150.00");
  await page
    .getByRole("textbox", { name: "Transaction date" })
    .fill("2026-12-15");
  await page.getByRole("button", { name: "Split transaction" }).click();
  const allocationOne = page
    .getByRole("heading", { name: "Allocation 1" })
    .locator("../..");
  await allocationOne
    .getByRole("combobox", { name: "Property" })
    .selectOption(propertyId);
  await allocationOne
    .getByRole("textbox", { name: "Allocation amount (GBP)" })
    .fill("100.00");
  await allocationOne.getByRole("button", { name: "Repairs" }).click();
  await expect(
    page.getByText("Remaining to allocate").locator(".."),
  ).toContainText("£50.00");
  await page.getByRole("button", { name: "Add allocation" }).click();
  const allocationTwo = page
    .getByRole("heading", { name: "Allocation 2" })
    .locator("../..");
  await expect(
    allocationTwo.getByRole("textbox", { name: "Allocation amount (GBP)" }),
  ).toHaveValue("50.00");
  await allocationTwo
    .getByRole("combobox", { name: "Allocation type" })
    .selectOption("personal");
  await expect(
    allocationTwo.getByRole("combobox", { name: "Property" }),
  ).toHaveCount(0);
  await expect(
    allocationTwo.getByText("Category", { exact: true }),
  ).toHaveCount(0);
  await allocationTwo
    .getByRole("textbox", { name: "Allocation amount (GBP)" })
    .fill("60.00");
  await expect(
    page.getByText("Allocations cannot exceed the transaction amount."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Add transaction" }),
  ).toBeDisabled();
  await allocationTwo
    .getByRole("textbox", { name: "Allocation amount (GBP)" })
    .fill("50.00");
  await expect(page.getByText("Fully allocated")).toBeVisible();
  await page.getByRole("button", { name: "Use standard entry" }).click();
  await expect(
    page.getByText(/Your split draft is kept until you save/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Split transaction" }).click();
  await expect(
    allocationTwo.getByRole("combobox", { name: "Allocation type" }),
  ).toHaveValue("personal");
  await page.screenshot({
    path: testInfo.outputPath("split-personal-expense.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Add transaction" }).click();
  await expect(
    page.getByRole("heading", { name: "Transaction", exact: true }),
  ).toBeVisible();
  expect(created).toMatchObject({
    amount: "150.00",
    allocations: [
      { allocationType: "property", propertyId, categoryId, amount: "100.00" },
      {
        allocationType: "personal",
        propertyId: null,
        categoryId: null,
        amount: "50.00",
      },
    ],
  });
  await expect(page.locator("dt").getByText("Property expenses")).toBeVisible();
  await expect(
    page.locator("dd").getByText("Personal expense", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(
    page.getByRole("heading", { name: "Edit transaction" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove allocation 2" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  expect(updated).toMatchObject({
    amount: "150.00",
    allocations: [
      { allocationType: "property", propertyId, categoryId, amount: "100.00" },
    ],
  });
  await page.route("**/api/transactions?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        transactions: [mixedRecord],
        total: 1,
        page: 1,
        pageSize: 20,
        summary: {
          totalIncome: "0",
          totalExpenses: "100.00",
          netCashFlow: "-100.00",
          needsReviewCount: 0,
        },
      }),
    }),
  );
  await page.goto("/transactions");
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(2);
  await expect(page.getByText("Personal portion")).toBeVisible();
  await expect(page.getByText("Property expenses £100.00")).toBeVisible();
  await expect(
    page
      .getByLabel("Transaction summary")
      .getByText("£100.00", { exact: true }),
  ).toBeVisible();
});

test("unallocated transaction can be allocated when editing", async ({
  page,
}) => {
  await mockSession(page);
  let updated: unknown;
  const unallocated = {
    ...record,
    amount: "75.00",
    allocatedAmount: "0",
    allocationStatus: "unallocated",
    allocations: [],
  };
  await page.route(`**/api/transactions/${transactionId}`, (route) => {
    if (route.request().method() === "PUT") {
      updated = route.request().postDataJSON();
      return route.fulfill({ status: 204 });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(unallocated),
    });
  });
  await page.goto(`/transactions/${transactionId}?edit=1`);
  await expect(
    page.getByRole("heading", { name: "Edit transaction" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Allocation 1" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Add allocation" }).click();
  const allocation = page
    .getByRole("heading", { name: "Allocation 1" })
    .locator("../..");
  await expect(
    allocation.getByRole("textbox", { name: "Allocation amount (GBP)" }),
  ).toHaveValue("75.00");
  await allocation
    .getByRole("combobox", { name: "Property" })
    .selectOption(propertyId);
  await allocation.getByRole("button", { name: "Repairs" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  expect(updated).toMatchObject({
    amount: "75.00",
    allocations: [
      { allocationType: "property", propertyId, categoryId, amount: "75.00" },
    ],
  });
});
