import type * as contracts from "@dafne/contracts";
import type { Json } from "@dafne/contracts";

/** Response of GET /dashboard, as it arrives in JSON (dates are strings). */
export type DashboardSummary = Json<contracts.DashboardSummary>;
