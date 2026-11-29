import { defineConfig } from "@playwright/test";

/**
 * Records the ~2-minute demo walkthrough as a video against a running Smogline (default: the live
 * Cloud Run URL). Usage: DEMO_URL=https://… npm run demo:video → demo-video/…/video.webm
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: ["demo.spec.ts"],
  timeout: 300_000,
  outputDir: "demo-video",
  reporter: "list",
  use: {
    baseURL: process.env.DEMO_URL ?? "https://smogline-199683411709.asia-south1.run.app",
    viewport: { width: 1280, height: 720 },
    video: { mode: "on", size: { width: 1280, height: 720 } },
    launchOptions: { slowMo: 60 },
    permissions: ["clipboard-read", "clipboard-write"],
    acceptDownloads: true,
  },
});
