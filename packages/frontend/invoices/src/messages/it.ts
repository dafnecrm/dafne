import type { InvoicesMessages } from "./en.ts";

/** Invoice texts in Italian: same keys as en.ts, checked by the type. */
export const it: InvoicesMessages = {
  title: "Documenti di fatturazione",
  singular: "Documento di fatturazione",
  new: "Nuovo documento di fatturazione",
  all: "Tutti i documenti di fatturazione",
  noun: "documenti di fatturazione",
  create: "Crea documento di fatturazione",
  editMeta: "Modifica documento di fatturazione",
  newDescription: "I dettagli del documento di fatturazione.",
  editDescription: "Il salvataggio sostituirà i dettagli del documento di fatturazione.",
  empty: {
    title: "Nessun documento di fatturazione trovato",
    filtered: "Nessun documento di fatturazione corrispondente a {filter}.",
    none: "Aggiungi il tuo primo documento di fatturazione per iniziare.",
  },
  deleteDescription: "Il documento di fatturazione non sarà più elencato o modificabile.",
  notFound: "Questo documento di fatturazione non esiste più.",
  sections: {
    dates: "Date",
    details: "Dettagli",
    items: "Linee"
  },
  fields: {
    createdAt: "Creato il",
    id: "ID",
    customerId: "ID Cliente",
    salesOrderId: "ID ordine di vendita",
    customer: "Cliente",
    salesOrder: "Ordine di vendita",
    status: "Stato",
    dueAt: "Scadenza",
    notes: "Note",
    paymentTermId: "Termine di pagamento",
    sentAt: "Sent at",
    paidAt: "Paid at",
    cancelledAt: "Cancelled at",
  },
  sent: {
    action: "Segna come inviato",
    confirm: "Invia documento di fatturazione",
    description: "Il documento di fatturazione verrà segnato come inviato e non sarà più modificabile. Il cliente verrà notificato.",
    title: "Inviare il documento di fatturazione al cliente?",
  },
  paid: {
    action: "Segna come pagato",
    confirm: "Segna documento di fatturazione come pagato",
    description: "Il documento di fatturazione verrà segnato come pagato.",
    title: "Segnare il documento di fatturazione come pagato?",
  },
  cancelled: {
    action: "Segna come annullato",
    confirm: "Annulla documento di fatturazione",
    description: "Il documento di fatturazione verrà segnato come annullato.",
    title: "Annullare il documento di fatturazione?",
  },
  status: {
    draft: "Draft",
    sent: "Inviato",
    paid: "Pagato",
    cancelled: "Annullato",
  },
  items: {
    add: 'Aggiungi'
  }
};
