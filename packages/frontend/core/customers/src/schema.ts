import { formOptions } from "@tanstack/react-form-nextjs";
import {
  customerAddressBodySchema,
  customerBodySchema,
  type CustomerType,
  type CustomerAddressBody,
  type CustomerAddressType,
  type CustomerBody,
  UserRole,
} from "@dafne/contracts";
import { formSchema } from "@dafne/frontend-forms";
import type { CustomerDetail, UserWithRole } from "./types.ts";
import { CUSTOMER_ADDRESS_TYPE_OPTIONS } from "./customers-table.ts";
import { type CustomersMessageKey } from "./messages/index.ts";

/**
 * Form values: every field is text, "" when blank, except the types
 * (picked from a list). Keys follow the contract.
 */
export type AddressFormValues = Record<
  Exclude<keyof CustomerAddressBody, "type">,
  string
> & { type: CustomerAddressType };
export type CustomerFormValues = Record<
  Exclude<keyof CustomerBody, "addresses" | "type">,
  string
> & {
  addresses: AddressFormValues[];
  type: CustomerType;
};

/**
 * The form validates with the backend's own schema (same rules and
 * messages), which turns "" in optional fields into null.
 */
export const customerSchema =
  formSchema<CustomerFormValues>()(customerBodySchema);

/** Validates one address, in the sheet that adds or edits it. */
export const addressSchema = formSchema<AddressFormValues>()(
  customerAddressBodySchema,
);

/**
 * The address types a `customerType` customer can still pick: the ones of
 * its type, minus those `used` by its other addresses (one of each).
 */
export function addressTypeOptions(
  customerType: CustomerType,
  used: readonly CustomerAddressType[],
) {
  return CUSTOMER_ADDRESS_TYPE_OPTIONS.filter(
    (option) =>
      option.customerType.includes(customerType) &&
      !used.includes(option.value),
  );
}

/** A new address: the first type still free (the form offers none when all are used). */
export const emptyAddress = (
  customerType: CustomerType,
  used: readonly CustomerAddressType[],
): AddressFormValues => ({
  type: (
    addressTypeOptions(customerType, used)[0] ??
    addressTypeOptions(customerType, [])[0]
  ).value,
  street: "",
  city: "",
  postalCode: "",
  region: "",
  countryCode: "",
});

export const TYPE_OPTIONS = [
  { value: "person", label: "customers.type.person" },
  { value: "company", label: "customers.type.company" },
] satisfies { value: CustomerType; label: CustomersMessageKey }[];

/**
 * Form values for a new customer, or for editing `customer`. With
 * `assignedTo` (unless the app hides it), a new customer's rep is the user,
 * when a sales rep.
 */
export function customerFormOpts(user: UserWithRole, customer?: CustomerDetail, assignedTo = true) {
  const defaultUserRoles: UserRole[] = ["salesrep"];
  return formOptions({
    defaultValues: {
      name: customer?.name ?? "",
      email: customer?.email ?? "",
      phone: customer?.phone ?? "",
      addresses:
        customer?.addresses.map((a) => ({
          type: a.type,
          street: a.street,
          city: a.city,
          postalCode: a.postalCode ?? "",
          region: a.region ?? "",
          countryCode: a.countryCode,
        })) ?? [],
      type: customer?.type ?? "company",
      birthDate: customer?.birthDate?.slice(0, 10) ?? "",
      fiscalCode: customer?.fiscalCode ?? "",
      vatNumber: customer?.vatNumber ?? "",
      notes: customer?.notes ?? "",
      language: customer?.language ?? "",
      paymentTermId: customer?.paymentTermId ?? "",
      assignedToId: customer?.assignedToId ?? (assignedTo && defaultUserRoles.includes(user.role as UserRole) ? user.id : ""),
    } satisfies CustomerFormValues as CustomerFormValues,
  });
}
