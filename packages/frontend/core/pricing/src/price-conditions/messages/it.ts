import type { PriceConditionsMessages } from "./en.ts";

/** Price condition texts in Italian: same keys as en.ts, checked by the type. */
export const it: PriceConditionsMessages = {
  title: "Condizioni di prezzo",
  singular: "Condizione di prezzo",
  new: "Nuova condizione di prezzo",
  all: "Tutte le condizioni di prezzo",
  noun: "condizioni di prezzo",
  create: "Crea condizione di prezzo",
  editMeta: "Modifica condizione di prezzo",
  newDescription: "Uno sconto sui preventivi e sugli ordini a cui si applica.",
  editDescription: "Salvando si sostituiscono i dati della condizione di prezzo.",
  empty: {
    title: "Nessuna condizione di prezzo trovata",
    filtered: "Nessuna condizione di prezzo dove {filter}.",
    none: "Aggiungi la prima condizione di prezzo per iniziare.",
  },
  deleteDescription:
    "La condizione di prezzo non sarà più elencata né modificabile.",
  notFound: "Questa condizione di prezzo non esiste più.",
  sections: { details: "Dettagli", quantity: "Quantità", validity: "Validità e ambito" },
  fields: {
    createdAt: "Aggiunta",
    id: "ID condizione di prezzo",
    name: "Nome",
    active: "Attiva",
    customerId: "Cliente",
    productId: "Prodotto",
    uomKind: "Tipo di unità",
    minQuantityUomId: "Unità",
    priority: "Priorità",
    discountPercent: "Sconto %",
    validFrom: "Valida dal",
    validTo: "Valida al",
    minQuantity: "Quantità oltre",
  },
  hints: {
    any: "Qualsiasi",
  },
  uomKind: {
    weight: "Peso",
    volume: "Volume",
    length: "Lunghezza",
    area: "Area",
    count: "Pezzi",
    time: "Tempo",
  },
};
