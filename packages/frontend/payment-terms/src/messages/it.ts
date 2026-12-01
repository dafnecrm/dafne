import type { PaymentTermsMessages } from "./en.ts";

/** Payment term texts in Italian: same keys as en.ts, checked by the type. */
export const it: PaymentTermsMessages = {
  all: "Tutti i termini di pagamento",
  create: "Crea termine di pagamento",
  deleteDescription:
    "Il termine di pagamento non sarà più elencato né modificabile.",
  editDescription:
    "Salvando si sostituiscono i dati del termine di pagamento.",
  editMeta: "Modifica termine di pagamento",
  empty: {
    filtered: "Nessun termine di pagamento dove {filter}.",
    none: "Aggiungi il primo termine di pagamento per iniziare.",
    title: "Nessun termine di pagamento trovato",
  },
  fields: {
    active: "Attivo",
    createdAt: "Aggiunto",
    days: "Giorni",
    description: "Descrizione",
    id: "Codice",
  },
  loadingPaymentTerms: "Ricerca termini di pagamento…",
  new: "Nuovo termine di pagamento",
  newDescription: "I dati del termine di pagamento.",
  notFound: "Questo termine di pagamento non esiste più.",
  noPaymentTerms: "Nessun termine di pagamento trovato.",
  noun: "termini di pagamento",
  paymentTermPlaceholder: "Scegli un termine di pagamento…",
  sections: {
    details: "Dettagli",
  },
  singular: "Termine di pagamento",
  title: "Termini di pagamento",
};
