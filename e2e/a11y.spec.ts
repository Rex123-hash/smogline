import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { makePlanForRohini, ownCaller } from "./helpers";

test.beforeEach(ownCaller);

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

test.describe("accessibility (axe, WCAG 2.2 AA)", () => {
  test("start page", async ({ page }) => {
    await page.goto("/");
    await expectNoViolations(page);
  });

  test("plan page", async ({ page }) => {
    await makePlanForRohini(page);
    await expectNoViolations(page);
  });

  for (const tab of ["Your day", "Swaps", "Ask Smogline"]) {
    test(`plan page, ${tab} tab`, async ({ page }) => {
      await makePlanForRohini(page);
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.getByRole("tabpanel", { name: tab })).toBeVisible();
      await expectNoViolations(page);
    });
  }

  test("how it works page", async ({ page }) => {
    await page.goto("/about");
    await expectNoViolations(page);
  });

  test("start page in Hindi", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "पूरा ऐप हिंदी में देखें" }).click();
    await expectNoViolations(page);
  });

  test("keyboard: the skip link comes first", async ({ page }) => {
    await page.goto("/about");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  });

  test("keyboard: the timeline moves by arrow keys", async ({ page }) => {
    await makePlanForRohini(page);
    const firstOpen = page.getByRole("group", { name: "PM2.5 hour by hour" }).locator('button[tabindex="0"]');
    await firstOpen.focus();
    const before = await firstOpen.getAttribute("aria-label");
    await page.keyboard.press("ArrowRight");
    const after = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    expect(after).not.toBe(before);
    expect(after).toMatch(/PM2\.5 \d+/);
  });

  test("no horizontal page scroll at 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await makePlanForRohini(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
