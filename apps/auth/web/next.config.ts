import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * The monorepo root: the workspace packages (@dafne/contracts,
 * @dafne/frontend-auth) live outside apps/auth/web/, so Turbopack must
 * build from the root to read them.
 */
const root = path.join(__dirname, "../../..");

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript sources.
  transpilePackages: [
    "@dafne/contracts",
    "@dafne/frontend-auth",
    "@dafne/frontend-api",
    "@dafne/frontend-ui",
    "@dafne/frontend-forms",
    "@dafne/frontend-data-table",
    "@dafne/frontend-changelog",
    "@dafne/frontend-logger",
    "@dafne/frontend-users",
    "@dafne/frontend-user-groups",
  ],
  // Loaded from node_modules by instrumentation.node.ts, not bundled.
  serverExternalPackages: ["@opentelemetry/sdk-node"],
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: { position: "bottom-right" },
  // `dafne dev` serves the apps at https://<app>.dafne.localhost: next dev
  // only serves its dev assets and HMR to the origins listed here.
  allowedDevOrigins: ["*.dafne.localhost"],
  // Better Auth runs in apps/auth/api; the browser calls it on this origin,
  // so there's no CORS and the session cookie it sets here (on the parent
  // domain with COOKIE_DOMAIN in apps/auth/api) reaches every app.
  //
  // The browser's telemetry (Grafana Faro, <Telemetry />) posts to
  // /telemetry on this origin, on to FARO_URL. Without it there's none.
  rewrites() {
    const auth = process.env.AUTH_URL ?? "http://localhost:3000";
    const faro = process.env.FARO_URL;
    return [
      { source: "/api/auth/:path*", destination: `${auth}/api/auth/:path*` },
      ...(faro ? [{ source: "/telemetry", destination: faro }] : []),
    ];
  },
  outputFileTracingRoot: root,
  turbopack: {
    root,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

/** Points next-intl at i18n/request.ts (the per-request locale and messages). */
const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
