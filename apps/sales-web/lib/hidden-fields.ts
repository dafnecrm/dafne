import type { CustomerDetail } from "@dafne/contracts";
import { hiddenFields } from "@dafne/frontend-ui/lib/hidden-fields";

/*
 * The fields of the shared resources (the frontend libs') this app doesn't
 * show: their pages pass them to <HiddenFields>, so the table, the detail
 * and the form leave them out.
 */

export const customersHiddenFields = hiddenFields<CustomerDetail>([]);
