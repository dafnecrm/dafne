import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "@dafne/frontend-notifications",
    globals: true,
    include: ["src/**/*.spec.ts"],
  },
});
