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
];

/** The scopes a project must have exactly one of. */
export const SCOPES = DEP_CONSTRAINTS.map((c) => c.sourceTag);

/**
 * Which backend areas (packages/backend/<area>, tag `area:<area>`) may
 * depend on which. `platform` (crud, fsm, changelog…) and `auth` (users,
 * groups, sessions) are the foundation every other area builds on; they
 * use each other (crud checks sessions, users keep a change log). Then
 * tasks, notifications (which schedule tasks), core (data every scenario
 * shares: customers, products…) and the scenarios (sales). Projects
 * without an area tag (apps, shared packages) aren't checked here.
 */
const FOUNDATION = ["area:platform", "area:auth"];
export const AREA_CONSTRAINTS = [
  { sourceTag: "area:platform", onlyDependOnLibsWithTags: FOUNDATION },
  { sourceTag: "area:auth", onlyDependOnLibsWithTags: FOUNDATION },
  { sourceTag: "area:tasks", onlyDependOnLibsWithTags: [...FOUNDATION, "area:tasks"] },
  { sourceTag: "area:notifications", onlyDependOnLibsWithTags: [...FOUNDATION, "area:tasks", "area:notifications"] },
  { sourceTag: "area:core", onlyDependOnLibsWithTags: [...FOUNDATION, "area:tasks", "area:notifications", "area:core"] },
  { sourceTag: "area:sales", onlyDependOnLibsWithTags: [...FOUNDATION, "area:tasks", "area:notifications", "area:core", "area:sales"] },
];

/** The areas a backend lib must have exactly one of. */
export const AREAS = AREA_CONSTRAINTS.map((c) => c.sourceTag);
