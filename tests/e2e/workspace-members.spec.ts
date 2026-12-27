import { expect, test } from "@playwright/test";

test("workspace owner manages restricted property access from Members", async ({
  page,
}) => {
  const workspaceId = "11111111-1111-4111-8111-111111111111";
  const memberId = "22222222-2222-4222-8222-222222222222";
  let assignedProperties: string[] = [];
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
  await page.route(`**/api/workspaces/${workspaceId}/members`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          userId: "user-owner",
          firstName: "Alex",
          middleNames: null,
          lastName: "Owner",
          email: "alex@example.test",
          role: "owner",
          joinedAt: "2026-01-01T00:00:00Z",
          assignedPropertyCount: 0,
        },
        {
          userId: memberId,
          firstName: "Sam",
          middleNames: null,
          lastName: "Member",
          email: "sam@example.test",
          role: "restricted_access",
          joinedAt: "2026-01-02T00:00:00Z",
          assignedPropertyCount: assignedProperties.length,
        },
      ]),
    }),
  );
  await page.route(`**/api/workspaces/${workspaceId}/invitations`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "[]",
    }),
  );
  await page.route(
    `**/api/workspaces/${workspaceId}/members/${memberId}/properties`,
    async (route) => {
      if (route.request().method() === "PUT") {
        assignedProperties = route.request().postDataJSON().propertyIds;
        await route.fulfill({ status: 204 });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ propertyIds: assignedProperties }),
        });
      }
    },
  );
  await page.route("**/api/properties?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        properties: [
          {
            id: "property-1",
            name: "North house",
            addressLine1: "1 North Street",
          },
        ],
        total: 1,
      }),
    }),
  );

  await page.goto("/settings/members");
  await expect(
    page.getByRole("heading", { name: "Members", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("sam@example.test")).toBeVisible();
  await page.getByRole("button", { name: "Assign properties" }).click();
  await page.getByRole("checkbox", { name: "North house" }).check();
  await page.getByRole("button", { name: "Save property access" }).click();
  await expect(page.getByText("1 property assigned")).toBeVisible();
  expect(assignedProperties).toEqual(["property-1"]);
});
