import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Resolve the "@/*" alias from tsconfig.json.
    tsconfigPaths: true,
    alias: {
      // Next.js handles "server-only" internally; outside Next it must be stubbed.
      "server-only": fileURLToPath(
        new URL("./test/server-only-stub.ts", import.meta.url)
      ),
    },
  },
  test: {
    environment: "node",
    // Keep `pnpm test` green until the first test file exists.
    passWithNoTests: true,
  },
});
