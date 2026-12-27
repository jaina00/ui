import { expect, test } from "@playwright/test";

test("new registration sets up its workspace before opening Home", async ({
  page,
}) => {
  const workspace = {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Alex Taylor's Property Business",
    role: "owner",
    createdAt: "2026-12-27T00:00:00Z",
  };
  let invitations: Record<string, unknown>[] = [];
  await page.route("**/api/auth/register", (route) =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        user_id: "user-1",
        email: "alex@example.test",
        workspace_id: workspace.id,
      }),
    }),
  );
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "user-1",
        email: "alex@example.test",
        first_name: "Alex",
        middle_names: null,
        last_name: "Taylor",
      }),
    }),
  );
  await page.route(`**/api/workspaces/${workspace.id}`, async (route) => {
    if (route.request().method() === "PATCH") {
      workspace.name = route.request().postDataJSON().name;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(workspace),
    });
  });
  await page.route("**/api/workspaces", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([workspace]),
    }),
  );
  await page.route(
    `**/api/workspaces/${workspace.id}/invitations`,
    async (route) => {
      if (route.request().method() === "POST") {
        const input = route.request().postDataJSON();
        const invitation = {
          ...input,
          id: `invitation-${invitations.length + 1}`,
          workspaceId: workspace.id,
          expiresAt: "2099-01-01T00:00:00Z",
          acceptedAt: null,
          cancelledAt: null,
        };
        invitations = [...invitations, invitation];
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify(invitation),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(invitations),
        });
      }
    },
  );
  await page.route(
    `**/api/workspaces/${workspace.id}/invitations/invitation-1`,
    async (route) => {
      invitations = invitations.filter(
        (invitation) => invitation.id !== "invitation-1",
      );
      await route.fulfill({ status: 204 });
    },
  );

  await page.goto("/register");
  await page.getByLabel("First name").fill("Alex");
  await page.getByLabel("Last name").fill("Taylor");
  await page.getByLabel("Email").fill("alex@example.test");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByLabel("Confirm password").fill("password123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/workspace\/setup\?workspaceId=/);
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Welcome to RealBalance, Alex!",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: "Set up your workspace" }),
  ).toBeVisible();
  await expect(page.getByLabel("Workspace name")).toHaveValue(
    "Alex Taylor's Property Business",
  );
  await page.getByLabel("Workspace name").fill("Family properties");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Add members to your workspace" }),
  ).toBeVisible();
  await expect(page.getByText("Family properties")).toHaveCount(0);
  await expect(
    page.getByText("Adding members is optional. You can invite them anytime."),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Pending invitations" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByLabel("Workspace name")).toHaveValue(
    "Family properties",
  );
  await page.getByRole("button", { name: "Continue" }).click();
  await page
    .getByRole("heading", { name: "Full access member" })
    .locator("../../..")
    .getByRole("button", { name: "Add member" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Add member" });
  await expect(dialog.getByLabel("Access level")).toHaveValue("full_access");
  await dialog.getByLabel("First name").fill("Jamie");
  await dialog.getByLabel("Last name").fill("Guest");
  await dialog.getByLabel("Email address").fill("jamie@example.test");
  await dialog.getByRole("button", { name: "Add member" }).click();
  await expect(page.getByText("Jamie Guest")).toBeVisible();
  await expect(
    page.getByText("Invitation emails have not been sent."),
  ).toBeVisible();
  await expect(page.getByText("Full access", { exact: true })).toBeVisible();
  expect(invitations).toHaveLength(1);
  await page
    .getByRole("button", { name: "Cancel invitation for Jamie Guest" })
    .click();
  await expect(
    page.getByRole("group", { name: "Cancel invitation confirmation" }),
  ).toBeVisible();
  expect(invitations).toHaveLength(1);
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Jamie Guest")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Pending invitations" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Go to dashboard" }).click();

  await expect(page).toHaveURL(/\/home$/);
  await expect(
    page.getByRole("heading", { name: "Welcome, Alex" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("realbalance-workspace:user-1"),
    ),
  ).toBe(workspace.id);
  expect(workspace.name).toBe("Family properties");
});
