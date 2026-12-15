// The documentation site, published on GitHub Pages
// (.github/workflows/pages.yml). Its pages are docs/*.md, copied by
// scripts/sync-docs.mjs: edit them there, not in src/content/docs.
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

const repo = "https://github.com/dafnecrm/dafne";

export default defineConfig({
  site: "https://dafnecrm.github.io",
  base: "/dafne",
  integrations: [
    starlight({
      title: "Dafne",
      customCss: ["./src/styles/custom.css"],
      description: "Dafne CRM: the monorepo, its platform and the dafne CLI.",
      social: [{ icon: "github", label: "GitHub", href: repo }],
      lastUpdated: false,
      // The order of the table in docs/README.md.
      sidebar: [
        { label: "Home", link: "/" },
        {
          label: "Start",
          items: ["getting-started", "structure", "nx", "boundaries"],
        },
        {
          label: "Platform",
          items: ["architecture", "databases", "contracts", "crud", "fsm", "changelog", "observability"],
        },
        {
          label: "Features",
          items: ["core-data", "pricing", "documents", "notifications", "tasks", "assistant"],
        },
        {
          label: "Apps",
          items: [
            "apps",
            {
              label: "Auth",
              items: ["auth", "auth-sign-in", "auth-sessions", "auth-users", "auth-two-factor", "auth-user-groups", "auth-permissions", "auth-data-scope"],
            },
            {
              label: "Sales",
              items: [
                "sales",
                "sales-data-scope",
                "sales-quotations",
                "sales-orders",
                "sales-invoices",
                "sales-pricing",
                "sales-documents",
                "sales-notifications",
                "sales-tasks",
                "sales-assistant",
              ],
            },
          ],
        },
        {
          label: "CLI",
          items: ["cli", "column-tags", "workflows"],
        },
        { label: "Contributing", items: ["contributing"] },
      ],
    }),
  ],
});
