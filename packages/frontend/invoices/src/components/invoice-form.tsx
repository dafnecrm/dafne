"use client";

import { revalidateLogic } from "@tanstack/react-form-nextjs";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@dafne/frontend-ui/components/button";
import { DetailSection } from "@dafne/frontend-ui/components/detail";
import { FieldGroup } from "@dafne/frontend-ui/components/field";
import { setServerError } from "@dafne/frontend-forms/client";
import { useResetOnLeave } from "@dafne/frontend-forms/client";
import {
  getCustomerPaymentTermId,
  getInvoicedPositions,
  getPaymentTerm,
  saveInvoice,
} from "../actions.ts";
import { invoiceFormOpts, invoiceSchema, STATUS_OPTIONS } from "../schema.ts";
import type { InvoiceDetail } from "../types.ts";
import { TagIcon, Trash2Icon } from "lucide-react";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import { useOptionLabels } from "@dafne/frontend-ui/hooks/use-option-labels";
import { InvoiceItemTable } from "./invoice-items-table.tsx";
import type {
  InvoiceStatus,
  Json,
  SalesOrderDetailItem,
} from "@dafne/contracts";
import { useMemo, useRef, useState } from "react";
import { useAppForm } from "../form-hook.ts";
import { fetchSalesOrder } from "@dafne/frontend-sales-orders/actions";
import { toast } from "@dafne/frontend-ui/components/toast";

type OrderItem = Json<SalesOrderDetailItem>;

/** `from` plus `days`, as a date field's value ("YYYY-MM-DD", local). */
function dueDateIn(days: number, from: Date) {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
/**
 * Creates an invoice, or edits `invoice`. Saving opens the invoice's page
 * (`<path>/<id>`, `path` being the app's invoices list).
 */
export function InvoiceForm({
  invoice,
  path,
  nextStatuses,
}: {
  invoice?: InvoiceDetail;
  path: string;
  nextStatuses?: InvoiceStatus[];
}) {
  const t = useTranslations();
  const currentStatus = invoice?.status ?? "draft";
  const next = invoice?.nextStatuses ?? nextStatuses;
  // Memoized: useOptionLabels recomputes when its array changes.
  const allowedOptions = useMemo(() => {
    const allowed = new Set<InvoiceStatus>([currentStatus, ...(next ?? [])]);
    return STATUS_OPTIONS.filter((option) => allowed.has(option.value));
  }, [currentStatus, next]);
  const statusOptions = useOptionLabels(allowedOptions);

  const form = useAppForm({
    ...invoiceFormOpts(invoice),
    // Validate on submit, then on every change.
    validationLogic: revalidateLogic(),
    validators: { onDynamic: invoiceSchema },
    onSubmit: async ({ value, formApi }) => {
      // Redirects on success, so only an error comes back.
      const result = await saveInvoice(invoice?.id ?? null, value, path);
      if (result?.error) {
        setServerError(formApi, result);
      }
    },
  });
  // The page stays mounted (hidden) after leaving it: start fresh next time.
  useResetOnLeave(form);

  // A new invoice takes the items of its sales order no other invoice
  // holds. They are kept to name their products and prices in the table
  // (the form holds only ids).
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  // Only the latest sales order's answer fills the items.
  const latestOrder = useRef("");
  // The customer of the loaded sales order: setting it isn't a change of customer.
  const orderItemsCustomer = useRef<number | null>(null);

  const loadOrderItems = async (salesOrderId: string) => {
    latestOrder.current = salesOrderId;
    if (!salesOrderId) {
      return;
    }
    try {
      const [order, invoiced] = await Promise.all([
        fetchSalesOrder(salesOrderId),
        getInvoicedPositions(salesOrderId),
      ]);
      if (latestOrder.current !== salesOrderId) {
        return;
      }
      if (!order) {
        toast.add({ type: "error", title: t("salesOrders.notFound") });
        return;
      }
      // Only the items no other invoice holds yet.
      const held = new Set(invoiced);
      const free = order.items.filter((item) => !held.has(item.position));
      form.setFieldValue(
        "items",
        free.map((item) => ({
          position: item.position,
          productId: item.productId,
          quantity: item.quantity,
          uomId: item.uomId,
        })),
      );
      setOrderItems(free);
      // The sales order's customer becomes the invoice's (its listener sets
      // the payment term).
      orderItemsCustomer.current = order.customerId;
      const customerId = String(order.customerId);
      if (form.getFieldValue("customerId") !== customerId) {
        form.setFieldValue("customerId", customerId);
      }
    } catch {
      if (latestOrder.current === salesOrderId) {
        toast.add({ type: "error", title: t("common.errors.generic") });
      }
    }
  };

  // The payment term gives the due date: its days after the invoice's date
  // (when it was created; today for a new one), that date when none. Only
  // the latest payment term's answer lands.
  const latestPaymentTerm = useRef("");
  const changePaymentTerm = async (paymentTermId: string) => {
    latestPaymentTerm.current = paymentTermId;
    try {
      const paymentTerm = paymentTermId
        ? await getPaymentTerm(paymentTermId)
        : null;
      if (latestPaymentTerm.current !== paymentTermId) {
        return;
      }
      // Gone since: no payment term (its listener sets the due date).
      if (paymentTermId && !paymentTerm) {
        form.setFieldValue("paymentTermId", "");
        return;
      }
      const from = invoice ? new Date(invoice.createdAt) : new Date();
      form.setFieldValue("dueAt", dueDateIn(paymentTerm?.days ?? 0, from));
    } catch {
      if (latestPaymentTerm.current === paymentTermId) {
        toast.add({ type: "error", title: t("common.errors.generic") });
      }
    }
  };

  // Another sales order: the items of the previous one no longer belong.
  const changeSalesOrder = (salesOrderId: string) => {
    form.setFieldValue("items", []);
    setOrderItems([]);
    orderItemsCustomer.current = null;
    void loadOrderItems(salesOrderId);
  };

  // The customer's payment term becomes the invoice's (its listener sets the
  // due date). Only the latest customer's answer lands.
  const latestCustomer = useRef("");
  const setCustomerPaymentTerm = async (customerId: string) => {
    latestCustomer.current = customerId;
    if (!customerId) {
      return;
    }
    try {
      const paymentTermId = await getCustomerPaymentTermId(customerId);
      if (latestCustomer.current === customerId) {
        form.setFieldValue("paymentTermId", paymentTermId ?? "");
      }
    } catch {
      if (latestCustomer.current === customerId) {
        toast.add({ type: "error", title: t("common.errors.generic") });
      }
    }
  };

  // Names and prices of the table's rows: the saved invoice's, or the sales order's.
  const known = invoice?.items ?? orderItems;
  const cancelHref = invoice
    ? `${path}/${encodeURIComponent(invoice.id)}`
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
            title={t("invoices.sections.details")}
            groupVariant="grid"
          >
            {/* The fields: dafne g/sync add one <form.AppField> per field of the contract's body. */}
            <form.AppField
              name="customerId"
              listeners={{
                // Another customer: its payment term becomes the invoice's, and
                // the sales order (and its items) no longer belong.
                onChange: ({ value }) => {
                  if (invoice) {
                    return;
                  }

                  void setCustomerPaymentTerm(value);
                  // Unless the sales order set this customer: it's theirs.
                  if (
                    form.getFieldValue("salesOrderId") &&
                    String(orderItemsCustomer.current) !== value
                  ) {
                    form.setFieldValue("salesOrderId", "");
                    changeSalesOrder("");
                  }
                },
              }}
            >
              {(field) => (
                <field.CustomerSelectField
                  label={t("invoices.fields.customerId")}
                  disabled={!!invoice}
                />
              )}
            </form.AppField>
            <form.Subscribe selector={(state) => state.values.customerId}>
              {(customerId) => (
                <form.AppField
                  name="salesOrderId"
                  listeners={{
                    onChange: ({ value }) => {
                      if (!invoice) {
                        changeSalesOrder(value);
                      }
                    },
                  }}
                >
                  {(field) => (
                    <field.SalesOrderSelectField
                      label={t("invoices.fields.salesOrderId")}
                      customerId={customerId}
                      // A new invoice: only completed orders with items left to invoice.
                      invoiceable={!invoice}
                      status={invoice ? undefined : "completed"}
                      disabled={!!invoice}
                    />
                  )}
                </form.AppField>
              )}
            </form.Subscribe>
            <form.AppField name="status">
              {(field) => (
                <field.SelectField
                  label={t("invoices.fields.status")}
                  options={statusOptions}
                >
                  <InputGroupAddon>
                    <TagIcon />
                  </InputGroupAddon>
                </field.SelectField>
              )}
            </form.AppField>
            <form.AppField
              name="paymentTermId"
              listeners={{
                onChange: ({ value }) => {
                  void changePaymentTerm(value);
                },
              }}
            >
              {(field) => (
                <field.PaymentTermSelectField
                  label={t("invoices.fields.paymentTermId")}
                />
              )}
            </form.AppField>
            <form.AppField name="dueAt">
              {(field) => (
                <field.DatePickerField label={t("invoices.fields.dueAt")} />
              )}
            </form.AppField>
            <form.AppField name="notes">
              {(field) => (
                <field.TextareaField
                  label={t("invoices.fields.notes")}
                  className="col-span-full"
                />
              )}
            </form.AppField>
          </DetailSection>

          {/**
           * Not mode="array": that re-renders only when its array version
           * changes, and reset() (on leaving the page) zeroes it, so new
           * values could be missed. The table follows every value instead.
           */}
          <form.AppField name="items">
            {(items) => (
              <>
                <DetailSection
                  title={t("invoices.sections.items")}
                  groupClassName="flex"
                >
                  <InvoiceItemTable
                    items={items.state.value.map((item) => ({
                      position: item.position,
                      productId: item.productId,
                      product: known.find((it) => it.position === item.position)
                        ?.product,
                      quantity: item.quantity,
                      price: known.find((it) => it.position === item.position)
                        ?.price,
                      uomId: item.uomId,
                    }))}
                    rowActions={(item, i) => (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => items.removeValue(i)}
                      >
                        <Trash2Icon />
                      </Button>
                    )}
                  />
                </DetailSection>
              </>
            )}
          </form.AppField>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href={cancelHref} />}
            >
              {t("common.cancel")}
            </Button>
            <form.SubmitButton
              label={t(invoice ? "common.saveChanges" : "invoices.create")}
            />
          </div>
        </FieldGroup>
      </form.AppForm>
    </form>
  );
}
