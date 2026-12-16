"use client";

import { createContext, useContext, type ReactNode } from "react";
import { isFieldHidden } from "@dafne/frontend-ui/lib/hidden-fields";

/*
 * Fields an app leaves out of a shared resource's pages (e.g. hr-web
 * hides the customers' sales rep): the app defines them in its
 * `lib/hidden-fields.ts` (`hiddenFields`, lib/hidden-fields) and the
 * resource's pages pass them here once:
 *
 *   <HiddenFields fields={customersHiddenFields}>…</HiddenFields>
 *
 * Then the table (DataTable) drops their columns and filters, the form
 * hook their fields, and <Detail field="salesRepId"> renders nothing.
 * It's presentation only: the API still has them.
 */

const HiddenFieldsContext = createContext<readonly string[]>([]);

/** The fields hidden in what it wraps; nested ones add to the outer ones. */
export function HiddenFields({
  fields = [],
  children,
}: {
  fields?: readonly string[];
  children: ReactNode;
}) {
  const outer = useContext(HiddenFieldsContext);
  return (
    <HiddenFieldsContext.Provider
      value={outer.length ? [...outer, ...fields] : fields}
    >
      {children}
    </HiddenFieldsContext.Provider>
  );
}

/** The fields hidden here. */
export function useHiddenFields(): readonly string[] {
  return useContext(HiddenFieldsContext);
}

/** Whether the field `name` is hidden here. */
export function useFieldHidden(name: string | undefined): boolean {
  return isFieldHidden(useContext(HiddenFieldsContext), name);
}

/** Renders `children` unless the field is hidden (for server components, as <Detail>). */
export function HiddenFieldGate({
  field,
  children,
}: {
  field: string;
  children: ReactNode;
}) {
  return useFieldHidden(field) ? null : children;
}
