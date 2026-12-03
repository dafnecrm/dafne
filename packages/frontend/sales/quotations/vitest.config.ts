import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "@dafne/frontend-quotations",
    globals: true,
    include: ["src/**/*.spec.ts"],
  },
});
