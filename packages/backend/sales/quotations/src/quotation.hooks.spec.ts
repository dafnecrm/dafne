import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DocumentsService } from '@dafne/backend-documents';
import type { EmailTemplateResolver, EmailsClient } from '@dafne/backend-notifications';
import type { CrudHookContext } from '@dafne/backend-crud';
import type { TransitionContext } from '@dafne/backend-fsm';
import type { QuotationBody, QuotationDetail, QuotationStatus } from '@dafne/contracts';
import type { SessionUser } from '@dafne/backend-session';
import type { SalesOrdersService } from '@dafne/backend-sales-orders';
import { CreateSalesOrderFromQuotation, QuotationIsDraftHook, SendQuotationPdfToCustomer } from './quotation.hooks.js';
import { QUOTATION_STATES } from './quotation.states.js';
import { CustomerHasAddressGuard, QuotationHasItemsGuard } from './quotation.guards.js';
import type { Transaction } from '@dafne/backend-database-sales';

describe('CreateSalesOrderFromQuotation', () => {
  const user = { id: 'u1' } as SessionUser;
  const findFirst = vi.fn();
  const tx = { query: { quotation: { findFirst } } } as unknown as Transaction;
  const salesOrders = { create: vi.fn() };
  const hook = new CreateSalesOrderFromQuotation(salesOrders as unknown as SalesOrdersService);
  const context = (changes: Partial<TransitionContext<QuotationStatus, number>> = {}) =>
    ({ id: 7, from: 'sent', to: 'accepted', tx, user, ...changes }) as TransitionContext<QuotationStatus, number>;

  beforeEach(() => vi.resetAllMocks());

  it("creates the quotation's sales order, with its items at its prices, in the transition's transaction", async () => {
    const items = [
      { position: 1, productId: 10, quantity: 2, uomId: 'box', price: 60 },
      { position: 2, productId: 11, quantity: 1, uomId: 'pc', price: 3.5 },
    ];
    findFirst.mockResolvedValue({ customerId: 3, typeId: 'STD', notes: 'n', items });

    await hook.run(context());

    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 7, deletedAt: { isNull: true } } }));
    expect(salesOrders.create).toHaveBeenCalledOnce();
    expect(salesOrders.create).toHaveBeenCalledWith(
      {
        customerId: 3,
        typeId: 'STD',
        notes: 'n',
        items: [
          { position: 1, productId: 10, quantity: 2, uomId: 'box' },
          { position: 2, productId: 11, quantity: 1, uomId: 'pc' },
        ],
      },
      user,
      { tx, quotationId: 7, prices: items },
    );
  });

  it('throws 404 when the quotation is gone', async () => {
    findFirst.mockResolvedValue(undefined);

    await expect(hook.run(context())).rejects.toThrow(NotFoundException);
    expect(salesOrders.create).not.toHaveBeenCalled();
  });

  it('needs a user, the sales order creator', async () => {
    await expect(hook.run(context({ user: undefined }))).rejects.toThrow(/needs a user/);
    expect(salesOrders.create).not.toHaveBeenCalled();
  });
});

describe('SendQuotationPdfToCustomer', () => {
  const user = { id: 'u1', name: 'Mario Rossi' } as SessionUser;
  const findFirst = vi.fn();
  const tx = { query: { quotation: { findFirst } } } as unknown as Transaction;
  const emails = { enqueue: vi.fn() };
  const templates = { templateIdFor: vi.fn() };
  const documents = { render: vi.fn() };
  const config = { get: vi.fn() };
  const hook = new SendQuotationPdfToCustomer(
    emails as unknown as EmailsClient,
    templates as unknown as EmailTemplateResolver,
    documents as unknown as DocumentsService,
    config as unknown as ConfigService,
  );
  const context = (changes: Partial<TransitionContext<QuotationStatus, number>> = {}) =>
    ({ id: 7, from: 'draft', to: 'sent', tx, user, ...changes }) as TransitionContext<QuotationStatus, number>;
  const quotation = {
    id: 7,
    validUntil: new Date('2026-12-31T00:00:00Z'),
    items: [{ price: 1000.1 }, { price: 250.2 }],
  };

  beforeEach(() => {
    vi.resetAllMocks();
    findFirst.mockResolvedValue({ ...quotation, customer: { email: 'c@d.e', name: 'ACME' } });
    documents.render.mockResolvedValue({ pdf: Buffer.from('pdf'), fileName: 'Q-7.pdf' });
    emails.enqueue.mockResolvedValue(true);
    templates.templateIdFor.mockResolvedValue(null);
  });

  it("enqueues the PDF to the customer in the transition's transaction", async () => {
    await hook.run(context());

    expect(documents.render).toHaveBeenCalledWith('quotation', '7', { actor: user, locale: 'en' });
    expect(emails.enqueue).toHaveBeenCalledWith(
      {
        key: expect.stringMatching(/^quotations\.sent\/7\/[0-9a-f-]{36}$/),
        to: 'c@d.e',
        templateId: 'quotation',
        variables: {
          quotationId: '7',
          customerName: 'ACME',
          validUntil: 'Dec 31, 2026',
          total: '€1,250.30',
          senderName: 'Mario Rossi',
        },
        attachments: [{ filename: 'Q-7.pdf', content: Buffer.from('pdf').toString('base64') }],
      },
      { tx },
    );
  });

  it('uses EMAIL_TEMPLATE_QUOTATION_SENT when set', async () => {
    config.get.mockReturnValue('tpl_q');

    await hook.run(context());

    expect(emails.enqueue).toHaveBeenCalledWith(expect.objectContaining({ templateId: 'tpl_q' }), { tx });
  });

  it("uses the email template of the customer's language, before the env var", async () => {
    findFirst.mockResolvedValue({ ...quotation, customer: { email: 'c@d.e', name: 'ACME', language: 'it' } });
    templates.templateIdFor.mockResolvedValue('quotation-it');
    config.get.mockReturnValue('tpl_q');

    await hook.run(context());

    expect(templates.templateIdFor).toHaveBeenCalledWith('quotation.sent', 'it');
    expect(documents.render).toHaveBeenCalledWith('quotation', '7', { actor: user, locale: 'it' });
    expect(emails.enqueue).toHaveBeenCalledWith(expect.objectContaining({ templateId: 'quotation-it' }), { tx });
  });

  it("formats the date and the total in the customer's language", async () => {
    findFirst.mockResolvedValue({ ...quotation, customer: { email: 'c@d.e', name: 'ACME', language: 'it' } });

    await hook.run(context());

    expect(emails.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: expect.objectContaining({ validUntil: '31 dic 2026', total: '1250,30\u00a0€' }),
      }),
      { tx },
    );
  });

  it("lets the render's error through (e.g. no template)", async () => {
    const error = new NotFoundException('documents.noTemplate');
    documents.render.mockRejectedValue(error);

    await expect(hook.run(context())).rejects.toBe(error);
    expect(emails.enqueue).not.toHaveBeenCalled();
  });

  it('answers 409 when the email cannot be queued', async () => {
    emails.enqueue.mockRejectedValue(new Error('redis down'));

    await expect(hook.run(context())).rejects.toThrow(ConflictException);
  });

  it('throws 404 when the quotation is gone', async () => {
    findFirst.mockResolvedValue(undefined);

    await expect(hook.run(context())).rejects.toThrow(NotFoundException);
    expect(documents.render).not.toHaveBeenCalled();
  });

  it('needs a user, whose rules the PDF follows', async () => {
    await expect(hook.run(context({ user: undefined }))).rejects.toThrow(/needs a user/);
  });
});

describe('QUOTATION_STATES', () => {
  it('creates the sales order only when a sent quotation is accepted', () => {
    expect(QUOTATION_STATES.sent?.accepted?.post).toEqual([CreateSalesOrderFromQuotation]);
    expect(QUOTATION_STATES.draft?.accepted).toBeUndefined();
  });

  it('keeps accepted, rejected and expired final: a quotation is accepted once', () => {
    expect(QUOTATION_STATES.accepted).toBeUndefined();
    expect(QUOTATION_STATES.rejected).toBeUndefined();
    expect(QUOTATION_STATES.expired).toBeUndefined();
  });

  it('needs items to send or accept', () => {
    expect(QUOTATION_STATES.draft?.sent?.guards).contains(QuotationHasItemsGuard);
    expect(QUOTATION_STATES.sent?.accepted?.guards).contains(QuotationHasItemsGuard);
  });

  it('needs customer address to send', () => {
    expect(QUOTATION_STATES.draft?.sent?.guards).contains(CustomerHasAddressGuard);
  });
});

describe('QuotationIsDraftHook', () => {
  const hook = new QuotationIsDraftHook();
  const item = { position: 1, productId: 10, quantity: 2, uomId: 'pc' };
  const previous = (status: QuotationStatus) =>
    ({
      id: 7,
      status,
      notes: 'old',
      customerId: 1,
      typeId: 'STD',
      validUntil: null,
      items: [{ ...item, product: { id: 10, name: 'A', uom: { id: 'pc', name: 'piece' } } }],
    }) as unknown as QuotationDetail;
  const run = (status: QuotationStatus, changes: Partial<QuotationBody> = {}) =>
    hook.run({
      operation: 'update',
      previous: previous(status),
      body: { notes: 'old', customerId: 1, typeId: 'STD', validUntil: null, items: [item], ...changes },
    } as CrudHookContext<number, QuotationBody, QuotationDetail>);

  it('lets a draft change anything', () => {
    expect(run('draft', { customerId: 2, items: [] })).toBeUndefined();
  });

  it('lets a sent quotation change its notes only', () => {
    expect(run('sent', { notes: 'new' })).toBeUndefined();
    expect(run('sent', { validUntil: new Date('2027-01-01') })).toBe('quotations.status.mustBeDraft');
    expect(run('sent', { items: [{ ...item, quantity: 3 }] })).toBe('quotations.status.mustBeDraft');
  });
});
