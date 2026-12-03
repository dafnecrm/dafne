import type { EmailTemplatesMessages } from "./en.ts";

/** Email template texts in Italian: same keys as en.ts, checked by the type. */
export const it: EmailTemplatesMessages = {
  title: "Modelli di email",
  singular: "Modello di email",
  new: "Nuovo modello di email",
  all: "Tutti i modelli di email",
  noun: "modelli di email",
  create: "Crea modello di email",
  editMeta: "Modifica modello di email",
  newDescription: "I dati del modello di email.",
  editDescription: "Salvando sostituisci i dati del modello di email.",
  empty: {
    title: "Nessun modello di email trovato",
    filtered: "Nessun modello di email dove {filter}.",
    none: "Aggiungi il primo modello di email per iniziare.",
  },
  deleteDescription: "Il modello di email non sarà più elencato né modificabile.",
  notFound: "Questo modello di email non esiste più.",
  sections: { details: "Dettagli" },
  hint: "Oggetto e testo si scrivono in Resend: qui, quale template Resend usano le email di ogni evento, secondo la lingua del destinatario (altrimenti l'inglese).",
  event: {
    quotation: { sent: "Offerta inviata al cliente" },
    invoice: { sent: "Documento di fatturazione inviato al cliente" },
    activity: { reminder: "Promemoria attività" },
  },
  languages: { en: "Inglese", it: "Italiano" },
  fields: {
    createdAt: "Aggiunto",
    id: "ID modello di email",
    event: "Evento",
    language: "Lingua",
    resendTemplateId: "ID template Resend",
    description: "Descrizione",
  },
};
