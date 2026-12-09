/**
 * Which projects may depend on which, by their Nx tag (`nx.tags` in each
 * package.json). The only place these rules are written: ESLint
 * (@nx/enforce-module-boundaries, frontend) and tools/check-boundaries.mjs
 * (every project, imports and package.json dependencies) both read them.
 *
 * - Only the backend reaches the database: the frontend depends on frontend
 *   and shared packages, never on a backend one (not even for types).
 * - Shared packages (contracts, auth-options) are used by both sides, so
 *   they depend only on other shared packages.
 */
export const DEP_CONSTRAINTS = [
  {
    sourceTag: "scope:frontend",
    onlyDependOnLibsWithTags: ["scope:frontend", "scope:shared"],
  },
  {
    sourceTag: "scope:backend",
    onlyDependOnLibsWithTags: ["scope:backend", "scope:shared"],
  },
  {
    sourceTag: "scope:shared",
    onlyDependOnLibsWithTags: ["scope:shared"],
  },
  {
    sourceTag: "scope:tooling",
    onlyDependOnLibsWithTags: ["scope:tooling"],
  },
  // The documentation site (apps/site): reads docs/, depends on no project.
  {
    sourceTag: "scope:docs",
    onlyDependOnLibsWithTags: [],
  },
];

/** The scopes a project must have exactly one of. */
export const SCOPES = DEP_CONSTRAINTS.map((c) => c.sourceTag);

/**
 * The areas of the libs, on both sides (packages/backend/<area>/<lib>,
 * packages/frontend/<area>/<lib>, tag `area:<area>`), in order, each with
 * the areas it may depend on besides itself. `platform` (crud,
 * fsm, changelog…) and `auth` (users, groups, sessions) are the foundation
 * every other area builds on; they use each other (crud checks sessions,
 * users keep a change log). Then tasks, notifications (which schedule
 * tasks), core (data every scenario shares: customers, products…) and the
 * scenarios (sales), which never use each other. Projects without an area
 * tag (apps, shared packages) aren't checked here.
 *
 * Plain data on purpose: `dafne g backend-area <name>` adds an area here,
 * and the CLI reads it (which tables a table may point to).
 */
export const AREA_RULES = {
  platform: ["auth"],
  auth: ["platform"],
  tasks: ["platform", "auth"],
  notifications: ["platform", "auth", "tasks"],
  core: ["platform", "auth", "tasks", "notifications"],
  sales: ["platform", "auth", "tasks", "notifications", "core"],
};

export const AREA_CONSTRAINTS = Object.entries(AREA_RULES).map(([area, uses]) => ({
  sourceTag: `area:${area}`,
  onlyDependOnLibsWithTags: [area, ...uses].map((a) => `area:${a}`),
}));

/** The areas a lib (backend or frontend) must have exactly one of. */
export const AREAS = AREA_CONSTRAINTS.map((c) => c.sourceTag);
