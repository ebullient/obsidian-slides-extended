import path from "node:path";
import { configDefaults, coverageConfigDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "obsidian": path.resolve(import.meta.dirname, "test/__mocks__/obsidian.ts"),
    },
  },
  test: {
    environment: "node",
    coverage: {
      provider: "istanbul",
      reportsDirectory: "coverage",
      reporter: [
        "text-summary",
        "text",
        "lcov",
      ],
      exclude: [
        ...coverageConfigDefaults.exclude,
        "**/*src/obsidianUtils.ts*",
        "**/*src/obsidianUtils.ts*/**",
      ],
    },
    include: [
      "**/__tests__/**/*.?([mc])[jt]s?(x)",
      "**/?(*.)+(spec|test).?([mc])[jt]s?(x)",
    ],
    exclude: [
      ...configDefaults.exclude,
      "docs/**",
      "reveal-dist/**",
      "test-vault/**",
    ],
  },
});
