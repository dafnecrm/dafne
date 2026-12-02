import { Logger, NotFoundException } from '@nestjs/common';
import type { TransitionContext } from '@dafne/backend-fsm';
import type { CrudHookContext } from '@dafne/backend-crud';
import type { InvoicesService } from '@dafne/backend-invoices';
import type { SessionUser } from '@dafne/backend-session';
import type { SalesOrderBody, SalesOrderDetail, SalesOrderStatus } from '@dafne/contracts';
import {
  CreateInvoiceFromSalesOrder,
  dueDate,
  SalesOrderIsDraftHook,
  SalesOrderLogPostHook,
  SalesOrderLogPreHook,
} from './sales-order.hooks.js';
import { SALES_ORDER_STATES } from './sales-order.states.js';
import type { Transaction } from '@dafne/backend-database-sales';

describe('sales order hooks', () => {
  const context = { id: 7, from: 'draft', to: 'open', user: { id: 'u1' } } as TransitionContext<SalesOrderStatus, number>;

  beforeEach(() => vi.restoreAllMocks());

  it('logs the transition before it runs', () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    new SalesOrderLogPreHook().run(context);
    expect(log).toHaveBeenCalledWith('Sales order 7: draft → open starting (user u1) - pre hook');
  });

  it('logs the transition once done', () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    new SalesOrderLogPostHook().run(context);
    expect(log).toHaveBeenCalledWith('Sales order 7: draft → open done - post hook');
  });
});

describe('SalesOrderIsDraftHook', () => {
  const hook = new SalesOrderIsDraftHook();

  const previous = (status: SalesOrderStatus) =>
    ({
      id: 7,
      status,
      notes: 'old',
      customerId: 1,
      typeId: 'STD',
      items: [
        { position: 1, productId: 10, quantity: 2, uomId: 'pc', product: { id: 10, name: 'A', uom: { id: 'pc', name: 'piece' } } },
        { position: 2, productId: 11, quantity: 1, uomId: 'box', product: { id: 11, name: 'B', uom: { id: 'kg', name: 'kilogram' } } },
      ],
    }) as unknown as SalesOrderDetail;

  const body = (changes: Partial<SalesOrderBody> = {}): SalesOrderBody => ({
    notes: 'old',
    customerId: 1,
    typeId: 'STD',
    items: [
      { position: 1, productId: 10, quantity: 2, uomId: 'pc' },
      { position: 2, productId: 11, quantity: 1, uomId: 'box' },
    ],
    ...changes,
  });

  const run = (status: SalesOrderStatus, changes?: Partial<SalesOrderBody>) =>
    hook.run({
      operation: 'update',
      previous: previous(status),
      body: body(changes),
    } as CrudHookContext<number, SalesOrderBody, SalesOrderDetail>);

  it('lets a draft change anything', () => {
    expect(run('draft', { customerId: 2, typeId: 'X', items: [] })).toBeUndefined();
  });

  it('lets an order that is not a draft be saved unchanged', () => {
    expect(run('open')).toBeUndefined();
  });

  it('lets an order that is not a draft change its notes', () => {
    expect(run('open', { notes: 'new' })).toBeUndefined();
  });

  it('ignores the status (the state machine checks it)', () => {
    expect(run('open', { status: 'draft' })).toBeUndefined();
  });

  it('ignores the order of the items', () => {
    expect(run('open', { items: [...body().items].reverse() })).toBeUndefined();
  });

  it('reads an item without a unit as in its product base unit', () => {
    const [first, second] = body().items;
    expect(run('open', { items: [{ ...first, uomId: null }, second] })).toBeUndefined();
    expect(run('open', { items: [first, { ...second, uomId: null }] })).toBe('salesOrders.status.mustBeDraft');
  });

  it.each<[string, Partial<SalesOrderBody>]>([
    ['customerId', { customerId: 2 }],
    ['typeId', { typeId: 'X' }],
    ['an item quantity', { items: [{ position: 1, productId: 10, quantity: 3, uomId: 'pc' }, { position: 2, productId: 11, quantity: 1, uomId: 'box' }] }],
    ['an item product', { items: [{ position: 1, productId: 12, quantity: 2, uomId: 'pc' }, { position: 2, productId: 11, quantity: 1, uomId: 'box' }] }],
    ['an item unit', { items: [{ position: 1, productId: 10, quantity: 2, uomId: 'dz' }, { position: 2, productId: 11, quantity: 1, uomId: 'box' }] }],
    ['the items', { items: [] }],
  ])('rejects a change of %s when not a draft', (_, changes) => {
    expect(run('open', changes)).toBe('salesOrders.status.mustBeDraft');
  });
});

describe('CreateInvoiceFromSalesOrder', () => {
  const user = { id: 'u1' } as SessionUser;
  const findFirst = vi.fn();
  const tx = { query: { salesOrder: { findFirst } } } as unknown as Transaction;
  const invoices = { create: vi.fn() };
  const hook = new CreateInvoiceFromSalesOrder(invoices as unknown as InvoicesService);
  const context = (changes: Partial<TransitionContext<SalesOrderStatus, number>> = {}) =>
    ({ id: 7, from: 'open', to: 'completed', tx, user, ...changes }) as TransitionContext<SalesOrderStatus, number>;
  const items = [
    { position: 1, productId: 10, quantity: 2, uomId: 'box', price: 60 },
    { position: 2, productId: 11, quantity: 1, uomId: 'pc', price: 3.5 },
  ];

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2026-11-27T22:30:00Z') });
  });

  afterEach(() => vi.useRealTimers());

  it("creates the order's invoice, with its items at its prices, due after the customer's payment term", async () => {
    findFirst.mockResolvedValue({ customerId: 3, customer: { paymentTermId: '30DF', paymentTerm: { days: 30 } }, items });

    await hook.run(context());

    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 7, deletedAt: { isNull: true } } }));
    expect(invoices.create).toHaveBeenCalledOnce();
    expect(invoices.create).toHaveBeenCalledWith(
      {
        customerId: 3,
        salesOrderId: 7,
        dueAt: new Date('2026-12-27T00:00:00Z'),
        paymentTermId: '30DF',
        notes: null,
        items: [
          { position: 1, productId: 10, quantity: 2, uomId: 'box' },
          { position: 2, productId: 11, quantity: 1, uomId: 'pc' },
        ],
      },
      user,
      { tx, prices: items },
    );
  });

  it('makes the invoice due today when the customer has no payment term', async () => {
    findFirst.mockResolvedValue({ customerId: 3, customer: { paymentTermId: null, paymentTerm: null }, items });

    await hook.run(context());

    expect(invoices.create.mock.calls[0][0].dueAt).toEqual(new Date('2026-11-27T00:00:00Z'));
    expect(invoices.create.mock.calls[0][0].paymentTermId).toBeNull();
  });

  it('throws 404 when the sales order is gone', async () => {
    findFirst.mockResolvedValue(undefined);

    await expect(hook.run(context())).rejects.toThrow(NotFoundException);
    expect(invoices.create).not.toHaveBeenCalled();
  });

  it("needs a user, the invoice's creator", async () => {
    await expect(hook.run(context({ user: undefined }))).rejects.toThrow(/needs a user/);
    expect(invoices.create).not.toHaveBeenCalled();
  });
});

describe('dueDate', () => {
  it('counts whole days from the date, at midnight UTC', () => {
    expect(dueDate(new Date('2026-12-15T10:00:00Z'), 30)).toEqual(new Date('2027-01-14T00:00:00Z'));
    expect(dueDate(new Date('2026-12-15T10:00:00Z'))).toEqual(new Date('2026-12-15T00:00:00Z'));
  });
});

describe('SALES_ORDER_STATES', () => {
  it('creates the invoice only when an open order is completed', () => {
    expect(SALES_ORDER_STATES.open?.completed?.post).toEqual([CreateInvoiceFromSalesOrder]);
    expect(SALES_ORDER_STATES.draft?.completed).toBeUndefined();
    expect(SALES_ORDER_STATES.completed).toBeUndefined();
  });
});
