"use client";

import { revalidateLogic } from "@tanstack/react-form-nextjs";
import { useTranslations } from "next-intl";
import { useOptionLabels } from "@dafne/frontend-ui/hooks/use-option-labels";
import {
  Building2Icon,
  IdCardIcon,
  MailIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  SquareUserIcon,
  TagIcon,
  Trash2Icon,
  LanguagesIcon,
  EllipsisVerticalIcon,
  CopyIcon,
  CalendarClockIcon,
} from "lucide-react";
import { LANGUAGES } from "@dafne/contracts";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@dafne/frontend-ui/components/button";
import { useFieldHidden } from "@dafne/frontend-ui/components/hidden-fields";
import { FieldGroup } from "@dafne/frontend-ui/components/field";
import { setServerError } from "@dafne/frontend-forms/client";
import { useAppForm } from "./form-hook.ts";
import { useResetOnLeave } from "@dafne/frontend-forms/client";
import type { CustomerDetail, UserWithRole } from "../types.ts";
import { CUSTOMER_TYPE_OPTIONS } from "../customers-table.ts";
import { saveCustomer } from "../actions.ts";
import { CustomerAddressSheet } from "./customer-address-drawer.tsx";
import {
  addressTypeOptions,
  customerFormOpts,
  customerSchema,
} from "../schema.ts";
import { CustomerAddressTable } from "./customer-address-table.tsx";
import { DetailSection } from "@dafne/frontend-ui/components/detail";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@dafne/frontend-ui/components/dropdown-menu";

/**
 * Creates a customer, or edits `customer`. Saving opens the customer's
 * page (`<path>/<id>`, `path` being the app's customers list); the
 * addresses are saved together with the rest.
 */
export function CustomerForm({
  customer,
  path,
  user,
  paymentTerms = [],
}: {
  customer?: CustomerDetail;
  path: string;
  /** current user */
  user: UserWithRole;
  /** The payment terms the customer can have (the app loads them). */
  paymentTerms?: readonly { id: string; description: string }[];
}) {
  const t = useTranslations();
  const typeOptions = useOptionLabels(CUSTOMER_TYPE_OPTIONS);
  // An app that hides the sales rep (hr-web) doesn't default it either.
  const assignedToHidden = useFieldHidden("assignedToId");
  const form = useAppForm({
    ...customerFormOpts(user, customer, !assignedToHidden),
    // Validate on submit, then on every change.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: customerSchema },
    onSubmit: async ({ value, formApi }) => {
      // Redirects on success, so only an error comes back.
      const result = await saveCustomer(customer?.id ?? null, value, path);
      if (result?.error) {
        setServerError(formApi, result);
      }
    },
  });
  // The page stays mounted (hidden) after leaving it: start fresh next time.
  useResetOnLeave(form);

  // The sheet that adds an address (index null) or edits addresses[index].
  // The index stays while it closes, so the content doesn't change mid-animation.
  const [addressSheet, setAddressSheet] = useState<{
    open: boolean;
    index: number | null;
    copyFromIndex?: number | null;
  }>({ open: false, index: null, copyFromIndex: null });

  const cancelHref = customer
    ? `${path}/${encodeURIComponent(customer.id)}`
    : path;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <form.AppForm>
        <FieldGroup>
          <form.FormErrors />

          <DetailSection
            title={t("customers.sections.details")}
            groupVariant="grid"
          >
            <form.AppField name="type">
              {(field) => (
                <field.SelectField
                  label={t("customers.fields.type")}
                  options={typeOptions}
                  // Chosen when the customer is created (the backend refuses a change).
                  disabled={!!customer}
                >
                  <InputGroupAddon>
                    <TagIcon />
                  </InputGroupAddon>
                </field.SelectField>
              )}
            </form.AppField>
            <form.Subscribe selector={(state) => state.values.type}>
              {(type) => (
                <>
                  <form.AppField name="name">
                    {(field) => (
                      <field.TextField
                        label={t(
                          type === "company"
                            ? "customers.fields.companyName"
                            : "customers.fields.name",
                        )}
                        autoComplete="off"
                        autoFocus
                      >
                        <InputGroupAddon>
                          <SquareUserIcon />
                        </InputGroupAddon>
                      </field.TextField>
                    )}
                  </form.AppField>
                  {/* Each type has its own fields; the other type's are cleared on save. */}
                  {type === "person" ? (
                    <>
                      <form.AppField name="birthDate">
                        {(field) => (
                          <field.DatePickerField
                            label={t("customers.fields.birthDate")}
                          />
                        )}
                      </form.AppField>
                      <form.AppField name="fiscalCode">
                        {(field) => (
                          <field.TextField
                            label={t("customers.fields.fiscalCode")}
                            autoComplete="off"
                            maxLength={16}
                            controlClassName="[&_input]:uppercase"
                          >
                            <InputGroupAddon>
                              <IdCardIcon />
                            </InputGroupAddon>
                          </field.TextField>
                        )}
                      </form.AppField>
                    </>
                  ) : (
                    <form.AppField name="vatNumber">
                      {(field) => (
                        <field.TextField
                          label={t("customers.fields.vatNumber")}
                          autoComplete="off"
                          maxLength={13}
                          controlClassName="[&_input]:uppercase"
                        >
                          <InputGroupAddon>
                            <Building2Icon />
                          </InputGroupAddon>
                        </field.TextField>
                      )}
                    </form.AppField>
                  )}
                </>
              )}
            </form.Subscribe>
            <form.AppField name="language">
              {(field) => (
                <field.SelectField
                  label={t("customers.fields.language")}
                  emptyLabel={t("customers.language.none")}
                  options={LANGUAGES.map((language) => ({
                    value: language,
                    label: t(`customers.language.${language}`),
                  }))}
                >
                  <InputGroupAddon>
                    <LanguagesIcon />
                  </InputGroupAddon>
                </field.SelectField>
              )}
            </form.AppField>
            <form.AppField name="paymentTermId">
              {(field) => (
                <field.SelectField
                  label={t("customers.fields.paymentTermId")}
                  emptyLabel={t("customers.paymentTerm.none")}
                  options={paymentTerms.map((term) => ({
                    value: term.id,
                    label: term.description,
                  }))}
                >
                  <InputGroupAddon>
                    <CalendarClockIcon />
                  </InputGroupAddon>
                </field.SelectField>
              )}
            </form.AppField>
            <form.AppField name="assignedToId">
              {(field) => (
                <field.UserSelectField
                  label={t("customers.fields.assignedToId")}
                  option={
                    customer?.assignedTo
                      ? { ...customer.assignedTo, role: null }
                      : null
                  }
                  roles={["salesrep"]}
                />
              )}
            </form.AppField>
            <form.AppField name="notes">
              {(field) => (
                <field.TextEditorField
                  label={t("customers.fields.notes")}
                  className="col-span-full"
                />
              )}
            </form.AppField>
          </DetailSection>

          <DetailSection
            title={t("customers.sections.contact")}
            groupVariant="grid"
          >
            <form.AppField name="email">
              {(field) => (
                <field.TextField
                  label={t("customers.fields.email")}
                  type="email"
                  autoComplete="off"
                  placeholder={t("common.emailPlaceholder")}
                >
                  <InputGroupAddon>
                    <MailIcon />
                  </InputGroupAddon>
                </field.TextField>
              )}
            </form.AppField>
            <form.AppField name="phone">
              {(field) => (
                <field.TextField
                  label={t("customers.fields.phone")}
                  type="tel"
                  autoComplete="off"
                  placeholder="+39 02 1234 5678"
                >
                  <InputGroupAddon>
                    <PhoneIcon />
                  </InputGroupAddon>
                </field.TextField>
              )}
            </form.AppField>
          </DetailSection>

          <DetailSection
            title={t("customers.sections.addresses")}
            groupClassName="flex"
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  setAddressSheet({
                    open: true,
                    index: null,
                  })
                }
              >
                <PlusIcon />
                {t("customers.addresses.add")}
              </Button>
            }
          >
            <form.AppField name="addresses">
              {(addresses) => (
                <>
                  <CustomerAddressTable
                    addresses={addresses.state.value}
                    rowActions={(address, i) => (
                      <>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("customers.addresses.editN", {
                                  n: i + 1,
                                })}
                              />
                            }
                          >
                            <EllipsisVerticalIcon />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuGroup>
                              <DropdownMenuLabel>
                                {t("common.actions")}
                              </DropdownMenuLabel>
                              <DropdownMenuItem
                                onClick={() =>
                                  setAddressSheet({
                                    open: true,
                                    index: i,
                                  })
                                }
                              >
                                <PencilIcon />
                                {t("common.edit")}
                              </DropdownMenuItem>
                              <form.Subscribe
                                selector={(state) => state.values.type}
                              >
                                {(customerType) => (
                                  <DropdownMenuItem
                                    // A copy needs a type still free (one of each).
                                    disabled={
                                      addressTypeOptions(
                                        customerType,
                                        addresses.state.value.map(
                                          (a) => a.type,
                                        ),
                                      ).length === 0
                                    }
                                    onClick={() =>
                                      setAddressSheet({
                                        open: true,
                                        index: null,
                                        copyFromIndex: i,
                                      })
                                    }
                                  >
                                    <CopyIcon />
                                    {t("common.copy")}
                                  </DropdownMenuItem>
                                )}
                              </form.Subscribe>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => addresses.removeValue(i)}
                              >
                                <Trash2Icon />
                                {t("common.delete")}
                              </DropdownMenuItem>
                            </DropdownMenuGroup>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </>
                    )}
                  />
                  <form.Subscribe selector={(state) => state.values.type}>
                    {(customerType) => (
                      <CustomerAddressSheet
                        open={addressSheet.open}
                        onOpenChange={(open) =>
                          setAddressSheet((sheet) => ({ ...sheet, open }))
                        }
                        customerType={customerType}
                        usedTypes={addresses.state.value
                          .filter((_, i) => i !== addressSheet.index)
                          .map((a) => a.type)}
                        address={
                          addressSheet.index === null
                            ? undefined
                            : addresses.state.value[addressSheet.index]
                        }
                        copyFrom={
                          addressSheet.copyFromIndex != null
                            ? addresses.state.value[addressSheet.copyFromIndex]
                            : undefined
                        }
                        onSave={(address) =>
                          addressSheet.index === null
                            ? addresses.pushValue(address)
                            : addresses.replaceValue(
                                addressSheet.index,
                                address,
                              )
                        }
                      />
                    )}
                  </form.Subscribe>
                </>
              )}
            </form.AppField>
          </DetailSection>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={cancelHref} />}
            >
              {t("common.cancel")}
            </Button>
            <form.SubmitButton
              label={t(customer ? "common.saveChanges" : "customers.create")}
            />
          </div>
        </FieldGroup>
      </form.AppForm>
    </form>
  );
}
