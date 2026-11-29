// Fails if a credential-shaped string appears in tracked files or in a build output directory.
// Usage: node scripts/scan-secrets.mjs            -> scans files tracked by git
//        node scripts/scan-secrets.mjs .next/static -> scans the client bundle
// Reports file and line only; never prints the matched value.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const patterns = [
  { name: "Google API key", regex: /AIza[0-9A-Za-z_-]{35}/ },
  { name: "Private key block", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { name: "Service account key file", regex: /"private_key_id"\s*:\s*"[0-9a-f]{20,}"/ },
  { name: "GitHub token", regex: /gh[pousr]_[A-Za-z0-9]{36,}/ },
  { name: "Gemini key assignment", regex: /GEMINI_API_KEY\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/ },
];

const binary = /\.(png|jpe?g|gif|webp|ico|woff2?|ttf|pdf|zip)$/i;

function walk(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const target = process.argv[2];
const files = target
  ? walk(target)
  : execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean);

const findings = [];
for (const file of files.filter((f) => !binary.test(f))) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, index) => {
    for (const { name, regex } of patterns) {
      if (regex.test(line)) findings.push(`${file}:${index + 1} ${name}`);
    }
  });
}

if (findings.length > 0) {
  process.stderr.write(`Possible secrets found:\n${findings.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write(`Secret scan clean (${files.length} files${target ? ` in ${target}` : ""}).\n`);
