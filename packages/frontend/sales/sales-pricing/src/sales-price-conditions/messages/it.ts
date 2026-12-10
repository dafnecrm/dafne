import type { SalesPriceConditionsMessages } from "./en.ts";

/** Sales price condition texts in Italian: same keys as en.ts, checked by the type. */
export const it: SalesPriceConditionsMessages = {
  title: "Condizioni di prezzo di vendita",
  singular: "Condizione di prezzo di vendita",
  new: "Nuova condizione di prezzo di vendita",
  all: "Tutte le condizioni di prezzo di vendita",
  noun: "condizioni di prezzo di vendita",
  create: "Crea condizione di prezzo di vendita",
  editMeta: "Modifica condizione di prezzo di vendita",
  newDescription:
    "Uno sconto sui preventivi e sugli ordini a cui si applica, di un tipo di ordine o di qualsiasi.",
  editDescription: "Salvando si sostituiscono i dati della condizione di prezzo di vendita.",
  empty: {
    title: "Nessuna condizione di prezzo di vendita trovata",
    filtered: "Nessuna condizione di prezzo di vendita dove {filter}.",
    none: "Aggiungi la prima condizione di prezzo di vendita per iniziare.",
  },
  deleteDescription:
    "La condizione di prezzo di vendita non si applicherà più, né sarà elencata o modificabile.",
  notFound: "Questa condizione di prezzo di vendita non esiste più.",
  fields: {
    id: "ID condizione di prezzo di vendita",
    salesOrderTypeId: "Tipo di ordine",
  },
};
