import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "@dafne/frontend-pricing",
    globals: true,
    include: ["src/**/*.spec.ts"],
  },
});
