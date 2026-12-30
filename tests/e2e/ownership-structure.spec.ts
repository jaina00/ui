import { expect, test } from "@playwright/test";

test("owner details saves an unsent MTD invitation after validating the email", async ({
  page,
}) => {
  const workspaceId = "11111111-1111-4111-8111-111111111111";
  const owner = {
    id: "owner-1",
    ownerType: "individual",
    firstName: "Jamie",
    middleNames: null,
    lastName: "Smith",
    companyName: null,
    mtdReportingEnabled: false,
    accountLinked: false,
    taxInvitationEmail: null,
  };
  let submittedEmail: string | null = null;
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
  await page.route("**/api/properties/owners/owner-1", (route) => {
    if (route.request().method() === "PUT") {
      submittedEmail = route.request().postDataJSON().taxInvitationEmail;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ...owner,
          mtdReportingEnabled: true,
          taxInvitationEmail: submittedEmail,
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ owner, properties: [] }),
    });
  });

  await page.goto("/properties/owners/owner-1");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await page.getByRole("button", { name: "Invite for MTD reporting" }).click();
  const dialog = page.getByRole("dialog", { name: "Invite for MTD reporting" });
  const email = dialog.getByRole("textbox", { name: "Email address" });
  const save = dialog.getByRole("button", { name: "Save invitation" });
  await expect(email).toHaveAttribute("required", "");
  await expect(save).toBeDisabled();
  await email.fill("invalid");
  await email.blur();
  await expect(dialog.getByText("Enter a valid email address.")).toBeVisible();
  await email.fill("jamie@example.test");
  await expect(save).toBeEnabled();
  await save.click();
  await expect(
    page.getByText(/Invitation pending for jamie@example.test/),
  ).toContainText("Invitation email has not yet been sent.");
  expect(submittedEmail).toBe("jamie@example.test");
});

test("new owner modal shows inline errors after blur and disables invalid submission", async ({
  page,
}) => {
  const workspaceId = "11111111-1111-4111-8111-111111111111";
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
  let ownerPosts = 0;
  await page.route("**/api/properties/owners", (route) => {
    if (route.request().method() === "POST") ownerPosts++;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "[]",
    });
  });

  await page.goto("/properties/ownership/new");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await page
    .getByRole("button", { name: "Owner not listed? Create new owner" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Create new owner" });
  const firstName = dialog.getByRole("textbox", { name: "First name" });
  const lastName = dialog.getByRole("textbox", { name: "Last name" });
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "Create owner" }),
  ).toBeDisabled();
  await firstName.focus();
  await lastName.focus();
  await dialog.getByRole("combobox", { name: "Owner type" }).focus();
  await expect(dialog.getByText("Enter a first name.")).toBeVisible();
  await expect(dialog.getByText("Enter a last name.")).toBeVisible();
  await expect(firstName).toHaveAttribute("aria-invalid", "true");
  await expect(lastName).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByText("Middle name(s) (optional)")).toBeVisible();
  await expect(dialog.getByRole("radio", { name: "Yes" })).toBeChecked();
  await firstName.fill("Jamie");
  await lastName.fill("Owner");
  const email = dialog.getByRole("textbox", { name: "Email address" });
  await expect(email).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Create owner" }),
  ).toBeDisabled();
  await email.fill("invalid");
  await email.blur();
  await expect(dialog.getByText("Enter a valid email address.")).toBeVisible();
  await email.fill("jamie@example.test");
  await expect(
    dialog.getByRole("button", { name: "Create owner" }),
  ).toBeEnabled();
  await dialog.getByRole("radio", { name: "No" }).check();
  await expect(
    dialog.getByRole("textbox", { name: "Email address" }),
  ).toHaveCount(0);
  await expect(
    dialog.getByRole("button", { name: "Create owner" }),
  ).toBeEnabled();
  await dialog
    .getByRole("combobox", { name: "Owner type" })
    .selectOption("company");
  await expect(
    dialog.getByText(
      /Limited companies are not subject to Making Tax Digital for Income Tax/,
    ),
  ).toBeVisible();
  const companyName = dialog.getByRole("textbox", { name: "Company name" });
  await expect(
    dialog.getByRole("button", { name: "Create owner" }),
  ).toBeDisabled();
  await companyName.focus();
  await dialog.getByRole("combobox", { name: "Owner type" }).focus();
  await expect(dialog.getByText("Enter a company name.")).toBeVisible();
  await companyName.fill("Example Properties Ltd");
  await expect(
    dialog.getByRole("button", { name: "Create owner" }),
  ).toBeEnabled();
  const cancelHeight = await dialog
    .getByRole("button", { name: "Cancel" })
    .evaluate((element) => element.getBoundingClientRect().height);
  const createHeight = await dialog
    .getByRole("button", { name: "Create owner" })
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(cancelHeight).toBe(createHeight);
  expect(ownerPosts).toBe(0);
});

test("ownership structure form searches owners and keeps its draft through the example", async ({
  page,
}, testInfo) => {
  const workspaceId = "11111111-1111-4111-8111-111111111111";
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
  await page.route("**/api/properties/owners", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "owner-a",
          ownerType: "individual",
          firstName: "Alice",
          middleNames: null,
          lastName: "Brown",
          companyName: null,
          propertyCount: 0,
          isCurrentUser: false,
        },
        {
          id: "owner-b",
          ownerType: "company",
          firstName: null,
          middleNames: null,
          lastName: null,
          companyName: "Blue Ltd",
          propertyCount: 0,
          isCurrentUser: false,
        },
      ]),
    }),
  );
  await page.goto("/properties/ownership/new");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  await expect(
    page.getByRole("heading", { name: "Owners and income & expense split" }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("ownership-create.png"),
    fullPage: true,
  });
  await expect(
    page.getByRole("textbox", { name: "Structure name" }),
  ).toHaveValue("");
  await page
    .getByRole("textbox", { name: "Structure name" })
    .fill("Family structure");
  await page.getByRole("button", { name: "Owner 1" }).click();
  await page
    .getByRole("textbox", { name: "Search owners for row 1" })
    .fill("alice");
  await expect(
    page.getByRole("button", { name: "Alice Brown, Individual" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Blue Ltd, Company" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Alice Brown, Individual" }).click();
  await page.getByRole("button", { name: "Split with another owner" }).click();
  await expect(
    page.getByRole("spinbutton", { name: "Income and expense percentage 1" }),
  ).toHaveValue("50");
  await expect(
    page.getByRole("spinbutton", { name: "Income and expense percentage 2" }),
  ).toHaveValue("50");
  await page.getByRole("button", { name: "Owner 2", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Alice Brown, Individual" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Blue Ltd, Company" }).click();
  await expect(
    page.getByRole("button", { name: "Create ownership structure" }),
  ).toBeEnabled();
  await expect(page.getByText("Cancel", { exact: true })).toHaveClass(/h-10/);
  await expect(
    page.getByRole("button", { name: "Create ownership structure" }),
  ).toHaveClass(/h-10/);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("button", { name: "Create ownership structure" }),
  ).toBeVisible();
  const pageWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(pageWidth).toBeLessThanOrEqual(390);
  await page
    .getByRole("button", { name: "Understanding ownership and income splits" })
    .click();
  await expect(
    page.getByText("Illustrative example: Husband and wife"),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Income and expense split: Husband/ }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Understanding ownership and income splits" })
    .click();
  await expect(
    page.getByText("Illustrative example: Husband and wife"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("textbox", { name: "Structure name" }),
  ).toHaveValue("Family structure");
  await expect(
    page.getByRole("button", { name: "Owner 1", exact: true }),
  ).toContainText("Alice Brown");
  await expect(
    page.getByRole("button", { name: "Owner 2", exact: true }),
  ).toContainText("Blue Ltd");
});

test("a two-owner structure visibly renders its 20/80 income split", async ({
  page,
}) => {
  const workspaceId = "11111111-1111-4111-8111-111111111111";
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
  await page.route("**/api/properties/ownership-structures", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "structure-1",
          name: "Shared property",
          assignedPropertyCount: 1,
          shares: [
            {
              propertyOwnerId: "owner-1",
              ownerDisplayName: "Alex Smith",
              ownerType: "individual",
              ownershipPercentage: "80.0000",
              incomeExpensePercentage: "20.0000",
            },
            {
              propertyOwnerId: "owner-2",
              ownerDisplayName: "Jamie Smith",
              ownerType: "individual",
              ownershipPercentage: "20.0000",
              incomeExpensePercentage: "80.0000",
            },
          ],
        },
      ]),
    }),
  );
  await page.goto("/properties/ownership");
  await page
    .getByRole("combobox", { name: "Workspace" })
    .selectOption(workspaceId);
  const card = page.getByRole("article").filter({ hasText: "Shared property" });
  await expect(card.getByText("20%")).toBeVisible();
  await expect(card.getByText("80%")).toBeVisible();
  const bar = card.getByTestId("income-expense-distribution");
  const dots = card.getByTestId("split-owner-dot");
  const segments = card.getByTestId("split-segment");
  await expect(bar).toBeVisible();
  await expect(dots).toHaveCount(2);
  await expect(segments).toHaveCount(2);
  const visual = await page.evaluate(() => {
    const bar = document.querySelector(
      '[data-testid="income-expense-distribution"]',
    )!;
    const dots = [
      ...document.querySelectorAll('[data-testid="split-owner-dot"]'),
    ];
    const segments = [
      ...document.querySelectorAll('[data-testid="split-segment"]'),
    ];
    return {
      barHeight: bar.getBoundingClientRect().height,
      dotSizes: dots.map((dot) => dot.getBoundingClientRect().width),
      segmentWidths: segments.map(
        (segment) => segment.getBoundingClientRect().width,
      ),
      dotColours: dots.map((dot) => getComputedStyle(dot).backgroundColor),
      segmentColours: segments.map(
        (segment) => getComputedStyle(segment).backgroundColor,
      ),
    };
  });
  expect(visual.barHeight).toBeGreaterThanOrEqual(5);
  expect(visual.dotSizes.every((size) => size >= 7)).toBe(true);
  expect(visual.dotColours).toEqual(visual.segmentColours);
  expect(
    visual.dotColours.every((colour) => colour !== "rgba(0, 0, 0, 0)"),
  ).toBe(true);
  const totalWidth = visual.segmentWidths[0] + visual.segmentWidths[1];
  expect(visual.segmentWidths[0] / totalWidth).toBeCloseTo(0.2, 1);
  expect(visual.segmentWidths[1] / totalWidth).toBeCloseTo(0.8, 1);
});
