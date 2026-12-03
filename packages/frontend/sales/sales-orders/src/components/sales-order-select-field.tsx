"use client";

import {
  useFieldContext,
  useErrorText,
  type BaseFieldProps,
} from "@dafne/frontend-forms/client";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@dafne/frontend-ui/components/field";
import { SalesOrderSelect } from "./sales-order-select.tsx";
import { cn } from "@dafne/frontend-ui/lib/utils";
import type { SalesOrderOption } from "../actions.ts";
import type { SalesOrderStatus } from "@dafne/contracts";

/**
 * A customer, picked by typing part of their name (see CustomerSelect).
 * The value is the customer's ID as text ("12"), "" when none is chosen.
 */
export function SalesOrderSelectField({
  label,
  placeholder,
  disabled,
  className,
  controlClassName,
  orientation,
  option,
  customerId,
  invoiceable,
  status,
}: BaseFieldProps & {
  placeholder?: string;
  disabled?: boolean;
  /** The value's sales order, when known (see the select). */
  option?: SalesOrderOption | null;
  customerId?: string | null,
  /** Only the orders an invoice can still be made from (see the select). */
  invoiceable?: boolean;
  /** Only the orders in this status. */
  status?: SalesOrderStatus;
}) {
  const field = useFieldContext<string>();
  const errorText = useErrorText();

  return (
    <Field
      className={className}
      orientation={orientation}
      data-invalid={!field.state.meta.isValid}
    >
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <SalesOrderSelect
        id={field.name}
        name={field.name}
        value={field.state.value}
        option={option}
        onValueChange={field.handleChange}
        onBlur={field.handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        className={cn("w-full", controlClassName)}
        customerId={customerId}
        invoiceable={invoiceable}
        status={status}
        aria-invalid={!field.state.meta.isValid}
      />
      <FieldError>
        {field.state.meta.errors.length > 0 &&
          [...new Set(errorText(field.state.meta.errors))].map((message, i) => (
            <p key={i}>{message}</p>
          ))}
      </FieldError>
    </Field>
  );
}
