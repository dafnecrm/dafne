import { documentFilters, DocumentsService } from "@dafne/backend-documents";
import { TransitionContext, TransitionHook, TransitionHookResult } from "@dafne/backend-fsm";
import { EmailsClient, EmailTemplateResolver } from "@dafne/backend-notifications";
import { DEFAULT_LANGUAGE, InvoiceStatus, msg } from "@dafne/contracts";
import { ConflictException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { INVOICE_DOCUMENT } from "./invoice.document.ts";
import { randomUUID } from "node:crypto";
import type { Transaction } from "@dafne/backend-database-sales";

/**
 * The Resend template of a sent invoice when no email template is set
 * for `invoice.sent` (in the customer's language or the default one), nor
 * EMAIL_TEMPLATE_QUOTATION_SENT.
 */
export const DEFAULT_INVOICE_SENT_TEMPLATE = 'invoice';

/**
 * Post hook of draft → sent: the invoice's PDF to its customer. The PDF
 * is rendered here, with the user's rules (the source's), and the email is
 * enqueued in the transition's transaction: EmailsWorker sends it once
 * that commits, and never if it rolls back. A missing template fails the
 * transition (404 documents.noTemplate), as does a queue that's down.
 */
@Injectable()
export class SendInvoicePdfToCustomer implements TransitionHook<InvoiceStatus, number> {
  private readonly logger = new Logger(SendInvoicePdfToCustomer.name);

  constructor(
    private readonly emails: EmailsClient,
    private readonly templates: EmailTemplateResolver,
    private readonly documents: DocumentsService,
    private readonly config: ConfigService,
  ) {}

  async run({ id, tx: write, user }: TransitionContext<InvoiceStatus, number>): Promise<TransitionHookResult> {
    // The transition's transaction, with the sales tables' relational queries.
    const tx = write as Transaction;
    // The PDF follows the user's rules (data scope): sending is a user's act.
    if (!user) {
      throw new Error(`Invoice ${id}: sending it needs a user.`);
    }
    const invoice = await tx.query.invoice.findFirst({
      columns: { id: true, salesOrderId: true },
      where: { id, deletedAt: { isNull: true } },
      with: {
        customer: { columns: { email: true, name: true, language: true } },
        items: { columns: { price: true } },
      },
    });
    if (!invoice) {
      throw new NotFoundException(msg('invoices.notFound'));
    }

    // The customer's language for both the PDF and the email.
    const language = invoice.customer.language || DEFAULT_LANGUAGE;
    const { pdf, fileName } = await this.documents.render(INVOICE_DOCUMENT, String(id), {
      actor: user,
      locale: language,
    });
    // Formatted as in the PDF (same filters, same language): the
    // template shows them as they are.
    const format = documentFilters(language);
    const total = Math.round(invoice.items.reduce((sum, item) => sum + item.price, 0) * 100) / 100;
    const templateId =
      (await this.templates.templateIdFor('invoice.sent', language)) ||
      this.config.get<string>('EMAIL_TEMPLATE_INVOICE_SENT') ||
      DEFAULT_INVOICE_SENT_TEMPLATE;
    try {
      await this.emails.enqueue(
        {
          // Each sending is its own email (sent → draft → sent sends twice).
          key: `invoices.sent/${id}/${randomUUID()}`,
          to: invoice.customer.email,
          templateId,
          variables: {
            invoiceId: String(id),
            customerName: invoice.customer.name,
            total: String(format.currency(total)),
            senderName: user.name,
            salesOrderId: String(invoice.salesOrderId)
          },
          attachments: [{ filename: fileName, content: Buffer.from(pdf).toString('base64') }],
        },
        { tx },
      );
    } catch (error) {
      this.logger.error(`Invoice ${id}: email not queued: ${error instanceof Error ? error.message : String(error)}`);
      throw new ConflictException(msg('notifications.emailNotSent'));
    }
  }
}
