import { expect, type Page, type TestInfo } from "@playwright/test";

/** Gives each test its own caller address, so the per-IP rate limits apply per test rather than across the whole suite. */
export async function ownCaller({ page }: { page: Page }, info: TestInfo): Promise<void> {
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `e2e-${info.project.name}-${info.testId}` });
}

/** Chooses Rohini from the place search and makes a plan with the default household. */
export async function makePlanForRohini(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("combobox", { name: "Town, city or neighbourhood" }).fill("Rohini");
  await page.getByRole("option", { name: "Rohini, Delhi" }).click();
  await expect(page.getByText(/Right now in Rohini/)).toBeVisible();
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page).toHaveURL(/\/plan\?lat=28\.74&lon=77\.07&name=Rohini&day=today/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Rohini");
}
