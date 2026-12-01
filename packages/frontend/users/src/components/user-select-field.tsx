'use client'

import { useFieldContext, useErrorText, type BaseFieldProps } from '@dafne/frontend-forms/client'
import { Field, FieldError, FieldLabel } from '@dafne/frontend-ui/components/field'
import { cn } from '@dafne/frontend-ui/lib/utils'
import { UserSelect } from './user-select.tsx'
import type { UserOption, UserRole } from '../types.ts'

/**
 * A user, picked by typing part of their name (see UserSelect); with
 * `roles`, only the users with one of those roles. The value
 * is the user's ID, "" when none is chosen.
 */
export function UserSelectField({
  label,
  placeholder,
  disabled,
  className,
  controlClassName,
  orientation,
  option,
  roles,
}: BaseFieldProps & {
  placeholder?: string
  disabled?: boolean
  /** The value's user, when known (see the select). */
  option?: UserOption | null
  /** Only the users with one of these roles (e.g. ["salesrep"]). */
  roles?: readonly UserRole[]
}) {
  const field = useFieldContext<string>()
  const errorText = useErrorText()

  return (
    <Field
      className={className}
      orientation={orientation}
      data-invalid={!field.state.meta.isValid}
    >
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <UserSelect
        id={field.name}
        name={field.name}
        value={field.state.value ?? ''}
        option={option}
        roles={roles}
        onValueChange={field.handleChange}
        onBlur={field.handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        className={cn('w-full', controlClassName)}
        aria-invalid={!field.state.meta.isValid} />
      <FieldError>
        {field.state.meta.errors.length > 0 &&
          [...new Set(errorText(field.state.meta.errors))].map(
            (message, i) => <p key={i}>{message}</p>
          )}
      </FieldError>
    </Field>
  )
}
