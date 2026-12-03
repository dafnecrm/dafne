import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "@dafne/frontend-sales-order-types",
    globals: true,
    include: ["src/**/*.spec.ts"],
  },
});
