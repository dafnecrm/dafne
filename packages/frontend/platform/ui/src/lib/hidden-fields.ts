/**
 * Whether the field `name` is among `hidden`: listed, or inside a listed
 * field (`addresses` hides `addresses[0].street`). No name: never. Plain
 * code, for server and client (components/hidden-fields, the tables).
 */
export function isFieldHidden(
  hidden: readonly string[],
  name: string | undefined,
): boolean {
  if (!name) {
    return false;
  }
  return hidden.some(
    (field) =>
      name === field ||
      name.startsWith(`${field}.`) ||
      name.startsWith(`${field}[`),
  );
}

/**
 * A resource's hidden fields in an app, checked against its type: the
 * app's `lib/<lib>.ts` (its configuration of the lib) defines one per
 * shared resource,
 *
 *   export const customersHiddenFields = hiddenFields<CustomerDetail>(["assignedToId"]);
 *
 * which the app's table config (`define<Plural>Table({ path, hidden })`)
 * and the resource's pages (<HiddenFields>, components/hidden-fields) take.
 */
export function hiddenFields<T>(
  fields: readonly Extract<keyof T, string>[],
): readonly Extract<keyof T, string>[] {
  return fields;
}
