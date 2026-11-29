import { expect, test } from "@playwright/test";
import { ownCaller } from "./helpers";

test.beforeEach(ownCaller);

test.describe("Use my location", () => {
  test("uses the shared position, rounded, and plans from it", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 28.66789, longitude: 77.45123 });
    await page.goto("/");
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.getByText(/Right now in My location/)).toBeVisible();
    await page.getByRole("button", { name: "Make my plan" }).click();
    await expect(page).toHaveURL(/lat=28\.67&lon=77\.45&name=My\+location/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("says how to fix it when the site's location permission is blocked", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Use my location" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Location is blocked for this site" })).toBeVisible();
  });
});
