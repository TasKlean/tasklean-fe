import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
  ]),
  {
    // A test fixture's `<a>` stands in for the `Link` the real component
    // renders, and jsdom has no router for it to bypass.
    files: ["**/*.test.tsx"],
    rules: { "@next/next/no-html-link-for-pages": "off" },
  },
  {
    rules: {
      // A leading underscore already means "deliberately unused" across this
      // codebase, chiefly the `_previous` every Server Action takes and ignores.
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
    },
  },
]);

export default eslintConfig;
