import { expect, test } from "@playwright/test";

test("the frontend foundation page loads", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", {
      name: "A clearer foundation for managing your portfolio.",
    }),
  ).toBeVisible();
});
