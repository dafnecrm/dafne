import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "@dafne/frontend-sales-pricing",
    globals: true,
    include: ["src/**/*.spec.ts"],
  },
});
