import { expect, test } from "@playwright/test";
import { makePlanForRohini, ownCaller } from "./helpers";

test.beforeEach(ownCaller);

test.describe("a family plans its day", () => {
  test("place → household → plan with all three asked-for sections and impact numbers", async ({ page }) => {
    await makePlanForRohini(page);
    await expect(page.getByRole("heading", { name: "PM2.5 hour by hour" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Three things that matter most" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Low-emission routines" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Indoor air hacks" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sustainable swaps" })).toBeVisible();
    await expect(page.getByText(/kg CO2 a week/).first()).toBeVisible();
    const details = page.locator("details").first();
    await details.locator("summary").click();
    await expect(details).toHaveAttribute("open", "");
    await expect(details.locator("p")).toBeVisible();
  });

  test("switches to tomorrow's plan", async ({ page }) => {
    await makePlanForRohini(page);
    await page.getByRole("link", { name: "Tomorrow" }).click();
    await expect(page).toHaveURL(/day=tomorrow/);
    await expect(page.getByRole("link", { name: "Tomorrow" })).toHaveAttribute("aria-current", "page");
  });

  test("asks Smogline a follow-up and sees what it checked", async ({ page }) => {
    await makePlanForRohini(page);
    await page.getByRole("button", { name: "Ask Smogline" }).click();
    const dialog = page.getByRole("dialog", { name: "Ask Smogline" });
    await dialog.getByLabel("Your question about the air or your plan").fill("When should we walk today?");
    await dialog.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(dialog.getByText(/Checked: Found the cleanest 1-hour window/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Ask Smogline" })).toBeFocused();
  });

  test("copies a community link that carries no household data", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "clipboard permissions are Chromium-only");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await makePlanForRohini(page);
    await page.getByRole("button", { name: "Copy community link" }).click();
    await expect(page.getByText(/Link copied/)).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toContain("view=community");
    expect(link).not.toMatch(/asthma|profile|adults/);
    await page.goto(link);
    await expect(page.getByText(/Community plan: for a typical household/)).toBeVisible();
  });

  test("switches the whole interface to Hindi", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "पूरा ऐप हिंदी में देखें" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.getByRole("heading", { name: "आप कहाँ हैं?" })).toBeVisible();
  });

  test("fills the form from one sentence", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel(/For example: we are four/).fill("We are four, my father-in-law has asthma, I drive 14 km");
    await page.getByRole("button", { name: "Fill the form for me" }).click();
    await expect(page.getByText("asthma at home")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByRole("spinbutton", { name: "One-way distance (km)" })).toHaveValue("14");
  });
});
