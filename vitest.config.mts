/**
 * Test harness for the whole app. `node` is the default environment because
 * most of what we test is pure logic; a component test opts into jsdom per file
 * with `// @vitest-environment jsdom`.
 *
 * Vitest suggests `isolate: false` on every run. It cuts the suite to a third
 * and fails 49 tests: files share a module registry, so one file's `vi.mock`
 * answers another's import. Measured, both ways. Do not take the hint.
 */

import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Non-UTC on purpose: on a UTC machine a naive `new Date(apiString)` is correct
// by accident, so the timestamp tests would pass against the very bug they exist
// to catch. Ljubljana also observes DST, so the summer and winter cases differ.
// Set on the process, not in `test.env`: that writes the worker's environment
// after Node has read the zone, so under `pool: "threads"` the pin is silently
// ignored and every test runs in the machine's own. `api-date.test.ts` asserts it.
process.env.TZ = "Europe/Ljubljana";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Mirrors tsconfig's `@/*`, so test imports match app imports.
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Vitest doesn't resolve React's "react-server" condition, so the real
      // package would hit its deliberate throw. Its own empty.js isn't
      // reachable — not in its exports map — hence a local stub.
      "server-only": fileURLToPath(new URL("./src/test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Worker threads rather than child processes: a file still gets its own
    // worker, and spawning one is cheaper. `isolate: false` would be cheaper
    // again and is refused, below.
    pool: "threads",
    // No globals: test files import `describe`/`it`/`expect` from vitest.
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    coverage: {
      provider: "v8",
      // lcov is what Sonar reads; text keeps a local run readable.
      reporter: ["text", "lcov"],
      reportsDirectory: "coverage",
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.{test,spec}.{ts,tsx}",
        "src/test/**",
        "src/**/*.types.ts",
        "src/app/**/layout.tsx",
        "src/app/**/page.tsx",
        "src/components/marketing/**",
        "src/components/app/group/board/board-content/board-content.tsx",
        "src/components/app/group/shell/rail-skeleton.tsx",
        "src/components/app/chrome/app-header/header-groups.tsx",
      ],
    },
    env: {
      // env.ts requires this, so without a default every test that builds a URL
      // would have to set a secret it is not about. The files asserting the
      // header's value set their own.
      BFF_HOP_SECRET: "vitest-bff-hop-secret-at-least-32-chars",
    },
  },
});
