"use client";

import {
  useErrorText,
  useFieldContext,
  type BaseFieldProps,
} from "@dafne/frontend-forms/client";
import {
  Field,
  FieldError,
  FieldLabel,
} from "@dafne/frontend-ui/components/field";
import { cn } from "@dafne/frontend-ui/lib/utils";
import type { PaymentTermOption } from "../types.ts";
import { PaymentTermSelect } from "./payment-term-select.tsx";

/**
 * A payment term, picked by typing part of its description (see
 * PaymentTermSelect). The value is the payment term's code, "" when none
 * is chosen.
 */
export function PaymentTermSelectField({
  label,
  placeholder,
  disabled,
  className,
  controlClassName,
  orientation,
  option,
}: BaseFieldProps & {
  placeholder?: string;
  disabled?: boolean;
  /** The value's payment term, when known (see the select). */
  option?: PaymentTermOption | null;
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
      <PaymentTermSelect
        id={field.name}
        name={field.name}
        value={field.state.value}
        option={option}
        onValueChange={field.handleChange}
        onBlur={field.handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        className={cn("w-full", controlClassName)}
        aria-invalid={!field.state.meta.isValid}
      />
      <FieldError>
        {field.state.meta.errors.length > 0 &&
          [...new Set(errorText(field.state.meta.errors))].map(
            (message, i) => <p key={i}>{message}</p>,
          )}
      </FieldError>
    </Field>
  );
}
