// Runs the production build locally with live air data and Gemini on Vertex AI (uses your gcloud
// Application Default Credentials). Usage: node scripts/run-local.mjs  (from any directory)
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const env = {
  ...process.env,
  PORT: process.env.PORT ?? "3200",
  HOSTNAME: "127.0.0.1",
  AI_ENABLED: "true",
  AI_PROVIDER: "vertex",
  GOOGLE_CLOUD_LOCATION: "global",
  GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite",
  GEMINI_FALLBACK_MODEL: process.env.GEMINI_FALLBACK_MODEL ?? "gemini-3.5-flash",
};
if (!env.GOOGLE_CLOUD_PROJECT) {
  process.stderr.write("Set GOOGLE_CLOUD_PROJECT to a project with Vertex AI enabled.\n");
  process.exit(1);
}
const child = spawn(process.execPath, [join(root, "scripts/start-standalone.mjs")], {
  cwd: root,
  env,
  stdio: "inherit",
});
child.on("exit", (code) => process.exit(code ?? 0));
