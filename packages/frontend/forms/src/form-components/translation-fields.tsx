'use client'

import { DEFAULT_LANGUAGE, TRANSLATION_LANGUAGES } from '@dafne/contracts'
import { FieldGroup, FieldLegend, FieldSet } from '@dafne/frontend-ui/components/field'
import type { AnyFieldApi } from '@tanstack/react-form-nextjs'
import { useLocale } from 'next-intl'
import type { ComponentType, ReactNode } from 'react'
import { fieldContext, useFormContext } from '../form-context.ts'
import { TextEditorField } from '../fields/text-editor-field.tsx'
import { TextField } from '../fields/text-field.tsx'
import { TextareaField } from '../fields/textarea-field.tsx'

/** A translated field: its key in the rows, its label and its input. */
export interface TranslationField {
  key: string
  label: string
  /** text (the default), a textarea, or the rich text editor. */
  input?: 'text' | 'textarea' | 'editor'
}

/**
 * The name of a language (e.g. "it") in the user's language ("Italian"),
 * the default language's without one.
 */
export function useLanguageName(): (language?: string) => string {
  const names = new Intl.DisplayNames([useLocale()], { type: 'language' })
  return (language = DEFAULT_LANGUAGE) => names.of(language) ?? language
}

/**
 * The inputs of a form's `translations` (rows from translationRows): a
 * group per language other than the default one, titled with its name in
 * the user's language, with `fields` in it. Inside `<form.AppForm>`.
 */
export function TranslationFields({
  fields,
  name = 'translations',
}: {
  fields: TranslationField[]
  /** The form value that holds the rows. */
  name?: string
}) {
  // The context's form knows no values: name the rows' fields by path.
  const form = useFormContext() as unknown as {
    Field: ComponentType<{ name: string; children: (field: AnyFieldApi) => ReactNode }>
  }
  const languageName = useLanguageName()

  return TRANSLATION_LANGUAGES.map((language, i) => (
    <FieldSet key={language}>
      <FieldLegend variant="label" className="capitalize">
        {languageName(language)}
      </FieldLegend>
      <FieldGroup className="grid gap-4 md:grid-cols-2">
        {fields.map(({ key, label, input = 'text' }) => (
          <form.Field key={key} name={`${name}[${i}].${key}`}>
            {(field) => (
              // The generic fields read their field from this context, as in form.AppField.
              <fieldContext.Provider value={field}>
                {input === 'editor' ? (
                  <TextEditorField label={label} className="col-span-full" />
                ) : input === 'textarea' ? (
                  <TextareaField label={label} className="col-span-full" lang={language} />
                ) : (
                  <TextField label={label} autoComplete="off" lang={language} />
                )}
              </fieldContext.Provider>
            )}
          </form.Field>
        ))}
      </FieldGroup>
    </FieldSet>
  ))
}
