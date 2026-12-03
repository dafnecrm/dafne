"use client";

import { CalendarClockIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@dafne/frontend-ui/components/combobox";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import { getPaymentTermOption, searchPaymentTerms } from "../actions.ts";
import type { PaymentTermOption } from "../types.ts";

/** Wait after the last keystroke before searching, so typing isn't a request per key. */
const SEARCH_DELAY_MS = 250;

/** How many matches the list shows. */
const SEARCH_LIMIT = 20;

/**
 * Picks a payment term by typing part of its description: the backend
 * searches the active ones (GET /payment-terms?description=…, through a
 * server action) as the user types. The value is the payment term's code,
 * "" when none is chosen.
 */
export function PaymentTermSelect({
  value,
  option,
  onValueChange,
  id,
  name,
  placeholder,
  disabled,
  className,
  onBlur,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}: {
  value: string;
  /** The value's payment term, when the caller has it: no lookup to name it. */
  option?: PaymentTermOption | null;
  onValueChange: (id: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  onBlur?: () => void;
  "aria-invalid"?: boolean;
  /** For a picker with no visible label, e.g. a table filter. */
  "aria-label"?: string;
}) {
  const t = useTranslations("paymentTerms");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PaymentTermOption[]>([]);
  const [searching, setSearching] = useState(true);
  const [chosen, setChosen] = useState<PaymentTermOption | null>(
    option ?? null,
  );
  // No search until the list is first opened: most visits never open it.
  const [opened, setOpened] = useState(false);

  // Search when the text changes; only the latest search lands.
  useEffect(() => {
    if (!opened) {
      return;
    }
    let current = true;
    const timer = setTimeout(
      () =>
        searchPaymentTerms({ search: query, limit: SEARCH_LIMIT })
          .then(
            (list) => current && setResults(list),
            () => current && setResults([]),
          )
          .finally(() => current && setSearching(false)),
      query ? SEARCH_DELAY_MS : 0,
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, opened]);

  // A value set from outside (e.g. editing an invoice): load its description.
  useEffect(() => {
    if (!value || chosen?.id === value) {
      return;
    }
    let current = true;
    getPaymentTermOption(value).then(
      (term) => current && setChosen(term),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [value, chosen]);

  const selected = value && chosen?.id === value ? chosen : null;

  return (
    <Combobox
      items={results}
      // The backend already filtered them.
      filter={null}
      onOpenChange={(open) => open && setOpened(true)}
      value={selected}
      onValueChange={(term: PaymentTermOption | null) => {
        setChosen(term);
        onValueChange(term ? term.id : "");
      }}
      onInputValueChange={(text) => {
        setQuery(text);
        setSearching(true);
      }}
      itemToStringLabel={(term: PaymentTermOption) => term.description}
      isItemEqualToValue={(a: PaymentTermOption, b: PaymentTermOption) =>
        a.id === b.id
      }
      name={name}
      disabled={disabled}
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder ?? t("paymentTermPlaceholder")}
        className={className}
        disabled={disabled}
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        showClear
        onBlur={onBlur}
      >
        <InputGroupAddon>
          <CalendarClockIcon />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>
          {searching ? t("loadingPaymentTerms") : t("noPaymentTerms")}
        </ComboboxEmpty>
        <ComboboxList>
          {(term: PaymentTermOption) => (
            <ComboboxItem key={term.id} value={term}>
              {term.description}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
