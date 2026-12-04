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
import { QuotationSelect } from "./quotation-select.tsx";
import { cn } from "@dafne/frontend-ui/lib/utils";
import type { QuotationOption } from "../actions.ts";
import type { QuotationStatus } from "@dafne/contracts";

/**
 * A quotation, picked by typing its id (see QuotationSelect).
 * The value is the quotation's ID as text ("12"), "" when none is chosen.
 */
export function QuotationSelectField({
  label,
  placeholder,
  disabled,
  className,
  controlClassName,
  orientation,
  option,
  customerId,
  status,
}: BaseFieldProps & {
  placeholder?: string;
  disabled?: boolean;
  /** The value's quotation, when known (see the select). */
  option?: QuotationOption | null;
  /** Only the customer's quotations. */
  customerId?: string | null;
  /** Only the quotations in this status. */
  status?: QuotationStatus;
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
      <QuotationSelect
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
