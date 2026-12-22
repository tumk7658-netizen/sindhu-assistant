import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: [
      { find: /^react-native$/, replacement: resolve(__dirname, "tests/stubs/react-native.ts") },
      { find: /^@\/(.*)$/, replacement: resolve(__dirname, "$1") },
    ],
  },
  test: { setupFiles: ["tests/setup.ts"], include: ["tests/**/*.test.ts", "lib/**/*.test.ts"] },
});
