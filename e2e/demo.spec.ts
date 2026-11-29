import { writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Shows a caption bar at the bottom of the page (added through the test runner, not the app). */
async function caption(page: Page, text: string, holdMs = 3_500) {
  // DEMO_CAPTIONS=off keeps the timing but draws nothing, for a version with a spoken voiceover instead.
  if (process.env.DEMO_CAPTIONS === "off") {
    await page.waitForTimeout(holdMs);
    return;
  }
  await page.evaluate((t) => {
    let bar = document.getElementById("demo-caption");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "demo-caption";
      Object.assign(bar.style, {
        position: "fixed",
        left: "0",
        right: "0",
        bottom: "0",
        zIndex: "9999",
        padding: "14px 24px",
        background: "rgba(29,27,24,0.92)",
        color: "#fff",
        font: "600 20px/1.4 system-ui, sans-serif",
        textAlign: "center",
      });
      document.body.appendChild(bar);
    }
    bar.textContent = t;
  }, text);
  await page.waitForTimeout(holdMs);
}

const slowType = (page: Page, text: string) => page.keyboard.type(text, { delay: 35 });

test("Smogline demo walkthrough", async ({ page }, testInfo) => {
  // Scene start times (seconds) for laying a voiceover on the recording: demo-video/.../markers.json
  const t0 = Date.now();
  const marks: [string, number][] = [];
  const mark = (scene: string) => marks.push([scene, (Date.now() - t0) / 1000]);
  mark("intro");
  await page.goto("/");
  await caption(
    page,
    "Every November, families in Delhi ask the same thing: when is the air safe? Smogline answers that, hour by hour.",
    4_500,
  );

  mark("area");
  await page.getByRole("combobox", { name: "Town, city or neighbourhood" }).click();
  await slowType(page, "Rohini");
  await page.getByRole("option").first().click();
  await expect(page.getByText(/Right now in Rohini/)).toBeVisible({ timeout: 15_000 });
  await caption(page, "Live air for my exact place, as an indicative Indian AQI (CPCB method).");

  mark("family");
  await page.getByLabel(/For example: we are four/).click();
  await slowType(
    page,
    "We are 2 adults and 2 kids, my father-in-law is 72 with asthma, I drive 14 km to Gurugram, the kids walk to school",
  );
  await page.getByRole("button", { name: "Fill the form for me" }).click();
  await expect(page.getByText(/Filled from your description/)).toBeVisible({ timeout: 20_000 });
  await caption(page, "I describe my household in one line. Gemini fills the form; I check it.", 4_000);

  mark("plan");
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "Tomorrow" }).click();
  await expect(page.getByRole("link", { name: "Tomorrow" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
  await caption(
    page,
    "Gemini writes the plan for my family. Tested code picks the times and computes every number.",
    4_500,
  );

  mark("timeline");
  await page.getByRole("heading", { name: "PM2.5 hour by hour" }).scrollIntoViewIfNeeded();
  await caption(
    page,
    "Overview: the 24-hour timeline with the cleanest window bracketed, the worst hatched, and the three steps that matter most.",
    5_000,
  );
  mark("keyboard");
  const group = page.getByRole("group", { name: "PM2.5 hour by hour" });
  await group.locator('button[tabindex="0"]').focus();
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(400);
  }
  await caption(page, "Fully keyboard and screen-reader friendly: each hour announces its PM2.5 and category.", 3_500);

  await page.evaluate(() => window.scrollTo(0, 0));
  mark("day");
  await page.getByRole("tab", { name: "Your day" }).click();
  await caption(page, "Your day: health first for my father-in-law, then low-emission routines and indoor air hacks.");
  const details = page.getByRole("tabpanel", { name: "Your day" }).locator("details").nth(1);
  await details.scrollIntoViewIfNeeded();
  await details.locator("summary").click();
  await caption(page, "Every step shows its impact, and exactly how it was calculated.", 4_000);

  await page.evaluate(() => window.scrollTo(0, 0));
  mark("swaps");
  await page.getByRole("tab", { name: "Swaps" }).click();
  await caption(
    page,
    "Sustainable swaps with CO2 saved: the metro instead of driving saves about 19.6 kg a week.",
    4_500,
  );

  mark("ask");
  await page.getByRole("tab", { name: "Ask Smogline" }).click();
  const panel = page.getByRole("tabpanel", { name: "Ask Smogline" });
  await panel.getByLabel("Your question about the air or your plan").click();
  await slowType(page, "Compare 5 pm and 3 pm for the kids to play outside tomorrow. Which is cleaner?");
  await panel.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
  await expect(panel.locator("article").first()).toBeVisible({ timeout: 45_000 });
  await caption(
    page,
    "Ask Smogline: Gemini calls the engine as a tool, so the answer uses computed numbers and shows what it checked.",
    6_000,
  );

  mark("hindi");
  await page.getByRole("tab", { name: "Overview" }).click();
  await page.getByRole("button", { name: "पूरा ऐप हिंदी में देखें" }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await caption(page, "Everything switches to Hindi for the elders at home, including Gemini's words.", 2_000);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(4_000);
  await page.getByRole("button", { name: "Switch the whole app to English" }).click();
  await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible({ timeout: 30_000 });

  mark("export");
  await page.getByRole("button", { name: "Export report" }).click();
  await caption(
    page,
    "Export report downloads the whole plan as one printable page, for the fridge or the society notice board.",
    4_500,
  );
  await page.getByRole("button", { name: "Copy community link" }).click();
  await caption(page, "The community link shares the place and day only, never the household's details.", 4_000);
  mark("closing");
  await caption(page, "Smogline: breathe on schedule. Validated inputs, rate limits, no API keys, 200+ tests.", 4_000);
  mark("end");
  writeFileSync(testInfo.outputPath("markers.json"), JSON.stringify(marks));
});
