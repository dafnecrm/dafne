"use client";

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
import {
  getQuotationOption,
  searchQuotations,
  type QuotationOption,
} from "../actions.ts";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import { SquareUserIcon } from "lucide-react";
import type { QuotationStatus } from "@dafne/contracts";

/** Wait after the last keystroke before searching, so typing isn't a request per key. */
const SEARCH_DELAY_MS = 250;

/** How many matches the list shows. */
const SEARCH_LIMIT = 20;

/**
 * Picks a quotation by typing its id: the backend searches
 * (GET /quotations?id=…, through a server action) as the user types. The
 * value is the quotation's ID as text (form values are strings), "" when
 * none is chosen.
 */
export function QuotationSelect({
  value,
  option,
  onValueChange,
  id,
  name,
  placeholder,
  disabled,
  className,
  customerId,
  status,
  onBlur,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}: {
  value: string;
  /** The value's quotation, when the caller has it: no lookup to name it. */
  option?: QuotationOption | null;
  onValueChange: (id: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** Only the customer's quotations. */
  customerId?: string | null;
  /** Only the quotations in this status. */
  status?: QuotationStatus;
  onBlur?: () => void;
  "aria-invalid"?: boolean;
  /** For a picker with no visible label, e.g. a table filter. */
  "aria-label"?: string;
}) {
  const t = useTranslations("salesOrders.quotationSelect");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QuotationOption[]>([]);
  const [searching, setSearching] = useState(true);
  const [chosen, setChosen] = useState<QuotationOption | null>(option ?? null);
  // No search until the list is first opened: most visits never open it.
  const [opened, setOpened] = useState(false);

  // Search when the text or the customer changes; only the latest search lands.
  useEffect(() => {
    if (!opened) {
      return;
    }
    let current = true;
    const timer = setTimeout(() => {
      setSearching(true);
      searchQuotations({ search: query, customerId, status, limit: SEARCH_LIMIT })
        .then(
          (list) => current && setResults(list),
          () => current && setResults([]),
        )
        .finally(() => current && setSearching(false));
    }, query ? SEARCH_DELAY_MS : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, opened, customerId, status]);

  // A value set from outside (e.g. a saved filter): load its name.
  useEffect(() => {
    if (!value || String(chosen?.id) === value) {
      return;
    }
    let current = true;
    getQuotationOption(value).then(
      (quotation) => current && setChosen(quotation),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [value, chosen]);

  const selected = value && String(chosen?.id) === value ? chosen : null;

  return (
    <Combobox
      items={results}
      // The backend already filtered them.
      filter={null}
      onOpenChange={(open) => open && setOpened(true)}
      value={selected}
      onValueChange={(quotation: QuotationOption | null) => {
        setChosen(quotation);
        onValueChange(quotation ? String(quotation.id) : "");
      }}
      onInputValueChange={(text) => {
        setQuery(text);
        setSearching(true);
      }}
      itemToStringLabel={(quotation: QuotationOption) => `${quotation.id} - ${quotation.customer.name}`}
      isItemEqualToValue={(a: QuotationOption, b: QuotationOption) =>
        a.id === b.id
      }
      name={name}
      disabled={disabled}
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder ?? t("placeholder")}
        className={className}
        disabled={disabled}
        aria-invalid={ariaInvalid}
        aria-label={ariaLabel}
        showClear
        onBlur={onBlur}
      >
        <InputGroupAddon>
          <SquareUserIcon />
        </InputGroupAddon>
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>
          {searching ? t("loading") : t("noneFound")}
        </ComboboxEmpty>
        <ComboboxList>
          {(quotation: QuotationOption) => (
            <ComboboxItem key={quotation.id} value={quotation}>
              <span>{quotation.id}</span>
              <span className="text-muted-foreground">{quotation.customer.name}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
