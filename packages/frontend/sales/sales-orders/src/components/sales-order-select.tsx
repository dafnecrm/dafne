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
  getSalesOrderOption,
  searchSalesOrders,
  type SalesOrderOption,
} from "../actions.ts";
import { InputGroupAddon } from "@dafne/frontend-ui/components/input-group";
import { SquareUserIcon } from "lucide-react";
import type { SalesOrderStatus } from "@dafne/contracts";

/** Wait after the last keystroke before searching, so typing isn't a request per key. */
const SEARCH_DELAY_MS = 250;

/** How many matches the list shows. */
const SEARCH_LIMIT = 20;

/**
 * Picks a sales order by typing part of their id: the backend searches
 * (GET /salesOrders?id=…, through a server action) as the user types. The
 * value is the sales order's ID as text (form values are strings), "" when
 * none is chosen.
 */
export function SalesOrderSelect({
  value,
  option,
  onValueChange,
  id,
  name,
  placeholder,
  disabled,
  className,
  customerId,
  invoiceable,
  status,
  onBlur,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}: {
  value: string;
  /** The value\'s sales order, when the caller has it: no lookup to name it. */
  option?: SalesOrderOption | null;
  onValueChange: (id: string) => void;
  id?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  customerId?: string | null,
  /** Only the orders an invoice can still be made from (an item no invoice holds). */
  invoiceable?: boolean;
  /** Only the orders in this status. */
  status?: SalesOrderStatus;
  onBlur?: () => void;
  "aria-invalid"?: boolean;
  /** For a picker with no visible label, e.g. a table filter. */
  "aria-label"?: string;
}) {
  const t = useTranslations("salesOrders");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SalesOrderOption[]>([]);
  const [searching, setSearching] = useState(true);
  const [chosen, setChosen] = useState<SalesOrderOption | null>(option ?? null);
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
      searchSalesOrders({ search: query, customerId, invoiceable, status, limit: SEARCH_LIMIT })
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
  }, [query, opened, customerId, invoiceable, status]);

  // A value set from outside (e.g. editing an order): load its name.
  useEffect(() => {
    if (!value || String(chosen?.id) === value) {
      return;
    }
    let current = true;
    getSalesOrderOption(value).then(
      (salesOrder) => current && setChosen(salesOrder),
      () => { },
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
      onValueChange={(salesOrder: SalesOrderOption | null) => {
        setChosen(salesOrder);
        onValueChange(salesOrder ? String(salesOrder.id) : "");
      }}
      onInputValueChange={(text) => {
        setQuery(text);
        setSearching(true);
      }}
      itemToStringLabel={(salesOrder: SalesOrderOption) => `${salesOrder.id} - ${salesOrder.customer.name}`}
      isItemEqualToValue={(a: SalesOrderOption, b: SalesOrderOption) =>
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
          {(salesOrder: SalesOrderOption) => (
            <ComboboxItem key={salesOrder.id} value={salesOrder}>
              <span>{salesOrder.id}</span>
              <span className="text-muted-foreground">{salesOrder.customer.name}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
