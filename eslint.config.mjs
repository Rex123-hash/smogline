import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import tseslint from "typescript-eslint";

/** The engine and air libraries stay pure: no React, no Next.js, no server code, no network clients. */
const libBoundary = {
  files: ["src/lib/**/*.ts"],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: ["react", "react-dom", "react/*", "next", "next/*"],
            message: "src/lib must not depend on React or Next.js.",
          },
          {
            group: ["@/server/*", "@/features/*", "@/components/*", "@/app/*"],
            message: "src/lib is the innermost layer.",
          },
          { group: ["@google/genai"], message: "Only src/server talks to Gemini." },
        ],
      },
    ],
  },
};

/** The engine decides and computes; it never reads the clock or the network. */
const enginePurity = {
  files: ["src/lib/engine/**/*.ts"],
  rules: {
    "no-restricted-syntax": [
      "error",
      {
        selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
        message: "Pass `now` in instead.",
      },
      { selector: "CallExpression[callee.name='fetch']", message: "The engine does no I/O." },
    ],
  },
};

/** Client code must never reach the server-only modules. */
const serverBoundary = {
  files: ["src/features/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": [
      "error",
      { patterns: [{ group: ["@/server/*"], message: "Call the API route instead of importing server code." }] },
    ],
  },
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.{ts,tsx}", "tests/**/*.{ts,tsx}", "e2e/**/*.ts"],
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "no-console": "error",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "max-lines": ["error", { max: 200, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 60, skipBlankLines: true, skipComments: true }],
      complexity: ["error", 12],
      "max-depth": ["error", 3],
      "max-params": ["error", 6],
    },
  },
  // Components are mostly markup; logic lives in hooks and .ts helpers that keep the 60-line limit.
  {
    files: ["src/**/*.tsx"],
    rules: { "max-lines-per-function": ["error", { max: 110, skipBlankLines: true, skipComments: true }] },
  },
  // Structured logs for Cloud Logging are written from one place only.
  { files: ["src/server/log.ts"], rules: { "no-console": "off" } },
  {
    files: ["tests/**/*.{ts,tsx}", "e2e/**/*.ts"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off", "max-lines-per-function": "off" },
  },
  libBoundary,
  enginePurity,
  serverBoundary,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "demo-video/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
