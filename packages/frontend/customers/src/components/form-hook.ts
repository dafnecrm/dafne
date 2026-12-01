import { createAppFormHook } from "@dafne/frontend-forms/client";
import { CountrySelectField } from "@dafne/frontend-geo/components/country-select-field";
import { UserSelectField } from "@dafne/frontend-users/components/user-select-field";

/** The customer forms' hook: the generic fields plus the country and user pickers. */
export const useAppForm = createAppFormHook({ CountrySelectField, UserSelectField });
