import type { TransitionContext, TransitionHook, TransitionHookResult } from '@dafne/backend-fsm';
import { DEFAULT_LANGUAGE, msg, UserRole, type QuotationBody, type QuotationDetail, type QuotationStatus } from '@dafne/contracts';
import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { draftOnlyHook } from '@dafne/backend-sales-orders/items';
import { SalesOrdersService } from '@dafne/backend-sales-orders';
import { QUOTATION_CHANGELOG } from './quotation.changelog.js';
import { EmailsClient, EmailTemplateResolver } from '@dafne/backend-notifications';
import { documentFilters, DocumentsService } from '@dafne/backend-documents';
import { QUOTATION_DOCUMENT } from './quotation.document.js';
import { schema, type Transaction } from '@dafne/backend-database-sales';
import { CrudHook, CrudHookContext, CrudHookResult } from '@dafne/backend-crud';
import { and, eq } from 'drizzle-orm';

/**
 * Pre hook of update: a quotation that isn't a draft may change only its
 * notes (what was sent stays as it was). The status isn't compared: the
 * state machine checks its changes.
 */
export const QuotationIsDraftHook = draftOnlyHook<QuotationBody, QuotationDetail>(
  QUOTATION_CHANGELOG,
  msg('quotations.status.mustBeDraft'),
);

/**
 * Post hook of sent → accepted: creates the quotation's sales order, in the
 * transition's transaction (a failure rolls the acceptance back). The order
 * starts in draft, with the quotation's customer, type, notes and items, at
 * the quotation's prices. `sales_order.quotation_id` is unique: one order
 * per quotation.
 */
@Injectable()
export class CreateSalesOrderFromQuotation implements TransitionHook<QuotationStatus, number> {
  // Not QuotationsService: it needs this machine, which needs its hooks.
  constructor(private readonly salesOrders: SalesOrdersService) { }

  async run({ id, tx: write, user }: TransitionContext<QuotationStatus, number>): Promise<void> {
    // The transition's transaction, with the sales tables' relational queries.
    const tx = write as Transaction;
    // The order's creator: accepting a quotation is a user's act.
    if (!user) {
      throw new Error(`Quotation ${id}: accepting it needs a user, the sales order's creator.`);
    }
    const quotation = await tx.query.quotation.findFirst({
      where: { id, deletedAt: { isNull: true } },
      columns: { customerId: true, typeId: true, notes: true },
      with: { items: { columns: { position: true, productId: true, quantity: true, uomId: true, price: true } } },
    });
    if (!quotation) {
      throw new NotFoundException(msg('quotations.notFound'));
    }
    const items = quotation.items.map(({ position, productId, quantity, uomId }) => ({
      position,
      productId,
      quantity,
      uomId,
    }));
    await this.salesOrders.create(
      { customerId: quotation.customerId, typeId: quotation.typeId, notes: quotation.notes, items },
      user,
      {
        tx,
        quotationId: id,
        prices: quotation.items,
      },
    );
  }
}

/**
 * The Resend template of a sent quotation when no email template is set
 * for `quotation.sent` (in the customer's language or the default one), nor
 * EMAIL_TEMPLATE_QUOTATION_SENT.
 */
export const DEFAULT_QUOTATION_SENT_TEMPLATE = 'quotation';

/**
 * Post hook of draft → sent: the quotation's PDF to its customer. The PDF
 * is rendered here, with the user's rules (the source's), and the email is
 * enqueued in the transition's transaction: EmailsWorker sends it once
 * that commits, and never if it rolls back. A missing template fails the
 * transition (404 documents.noTemplate), as does a queue that's down.
 */
@Injectable()
export class SendQuotationPdfToCustomer implements TransitionHook<QuotationStatus, number> {
  private readonly logger = new Logger(SendQuotationPdfToCustomer.name);

  constructor(
    private readonly emails: EmailsClient,
    private readonly templates: EmailTemplateResolver,
    private readonly documents: DocumentsService,
    private readonly config: ConfigService,
  ) {}

  async run({ id, tx: write, user }: TransitionContext<QuotationStatus, number>): Promise<TransitionHookResult> {
    // The transition's transaction, with the sales tables' relational queries.
    const tx = write as Transaction;
    // The PDF follows the user's rules (data scope): sending is a user's act.
    if (!user) {
      throw new Error(`Quotation ${id}: sending it needs a user.`);
    }
    const quotation = await tx.query.quotation.findFirst({
      where: { id, deletedAt: { isNull: true } },
      columns: { id: true, validUntil: true },
      with: {
        customer: { columns: { email: true, name: true, language: true } },
        items: { columns: { price: true } },
      },
    });
    if (!quotation) {
      throw new NotFoundException(msg('quotations.notFound'));
    }

    // The customer's language for both the PDF and the email.
    const language = quotation.customer.language || DEFAULT_LANGUAGE;
    const { pdf, fileName } = await this.documents.render(QUOTATION_DOCUMENT, String(id), {
      actor: user,
      locale: language,
    });
    // Formatted as in the PDF (same filters, same language): the
    // template shows them as they are.
    const format = documentFilters(language);
    const total = Math.round(quotation.items.reduce((sum, item) => sum + item.price, 0) * 100) / 100;
    const templateId =
      (await this.templates.templateIdFor('quotation.sent', language)) ||
      this.config.get<string>('EMAIL_TEMPLATE_QUOTATION_SENT') ||
      DEFAULT_QUOTATION_SENT_TEMPLATE;
    try {
      await this.emails.enqueue(
        {
          // Each sending is its own email (sent → draft → sent sends twice).
          key: `quotations.sent/${id}/${randomUUID()}`,
          to: quotation.customer.email,
          templateId,
          variables: {
            quotationId: String(id),
            customerName: quotation.customer.name,
            validUntil: String(format.date(quotation.validUntil)),
            total: String(format.currency(total)),
            senderName: user.name,
          },
          attachments: [{ filename: fileName, content: Buffer.from(pdf).toString('base64') }],
        },
        { tx },
      );
    } catch (error) {
      this.logger.error(`Quotation ${id}: email not queued: ${error instanceof Error ? error.message : String(error)}`);
      throw new ConflictException(msg('notifications.emailNotSent'));
    }
  }
}

/**
 * Check the assignee have a back office or sales role. If assignee is a sales rep then
 * he should also be the customer sales rep.
 */
@Injectable()
export class CheckQuotationAssignment implements CrudHook<number, QuotationBody, QuotationDetail> {
  async run(context: CrudHookContext<number, QuotationBody, QuotationDetail>): Promise<CrudHookResult> {
    if (!context.body?.customerId || !context.body.assignedToId) {
      return;
    }

    const tx = context.tx as Transaction;

    const assignedToUser = await tx.query.user.findFirst({
      columns: { id: true, role: true },
      where: { id: context.body.assignedToId },
    });
    const roles: UserRole[] = ['backoffice', 'salesrep'];

    if (!roles.includes(assignedToUser?.role as UserRole)) {
      return msg('quotations.assignee.invalidRole');
    }

    if (assignedToUser?.role === 'salesrep') {
      const count = await tx.$count(schema.customer, and(
        eq(schema.customer.id, context.body.customerId),
        eq(schema.customer.assignedToId, assignedToUser.id)
      ));

      if (count <= 0) {
        return msg('quotations.assignee.notCustomerSalesRep');
      }
    }
  }
}
