import { withUser } from '@dafne/backend-session';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { and, asc, desc, eq, isNull, ne } from 'drizzle-orm';
import { invoiceBodySchema, type InvoiceBodyInput } from '@dafne/contracts';
import { CrudHooksRegistry, type Actor } from '@dafne/backend-crud';
import { InvoicesService } from './invoices.service.js';
import { getStateMachineToken } from '@dafne/backend-fsm';
import { ProductsService } from '@dafne/backend-products';
import { INVOICE_STATE_MACHINE } from './invoice.transition.js';
import { schema, visibleViaCustomer } from '@dafne/backend-database-sales';

/** A signed-in user, as the services get it; only the id matters here. */
const actor = (id: string) => ({ id }) as Actor;

/** A body as the validation pipe hands it to the service. */
const body = (input: InvoiceBodyInput) => invoiceBodySchema.parse(input);

const { invoice, invoiceItem, customer, salesOrder, salesOrderType } = schema;
const notDeleted = isNull(invoice.deletedAt);

describe('InvoicesService', () => {
  let service: InvoicesService;
  // The state machine: no transition runs, no status follows.
  const stateMachine = { transition: vi.fn(), nextStatuses: vi.fn() };
  const rows = [{ id: 1 }];
  // Chainable stand-in for db.select().from().where().orderBy().limit().offset()
  const select = {
    from: vi.fn(),
    innerJoin: vi.fn(),
    leftJoin: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    offset: vi.fn(),
  };
  // Stand-ins for insert().values().returning() and update().set().where()
  const insert = { values: vi.fn(), returning: vi.fn() };
  const update = { set: vi.fn(), where: vi.fn() };
  const findFirst = vi.fn();
  const products = { units: vi.fn() };
  // Stand-in for delete().where()
  const remove = { where: vi.fn() };
  const db = {
    transaction: vi.fn(),
    select: vi.fn(),
    selectDistinct: vi.fn(),
    $count: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    query: { invoice: { findFirst } },
  };
  const found = { id: 1 };

  beforeEach(async () => {
    vi.resetAllMocks();
    stateMachine.nextStatuses.mockReturnValue([]);
    // The transaction runs on the same mock db.
    db.transaction.mockImplementation((run: (tx: typeof db) => unknown) =>
      run(db),
    );
    db.select.mockReturnValue(select);
    db.selectDistinct.mockReturnValue(select);
    select.from.mockReturnValue(select);
    select.innerJoin.mockReturnValue(select);
    select.leftJoin.mockReturnValue(select);
    select.where.mockReturnValue(select);
    select.orderBy.mockReturnValue(select);
    select.limit.mockReturnValue(select);
    select.offset.mockResolvedValue(rows);
    db.$count.mockResolvedValue(42);
    db.insert.mockReturnValue(insert);
    insert.values.mockReturnValue(insert);
    insert.returning.mockResolvedValue([{ id: 1 }]);
    db.update.mockReturnValue(update);
    update.set.mockReturnValue(update);
    update.where.mockResolvedValue({ rowCount: 1 });
    findFirst.mockResolvedValue(found);
    db.delete.mockReturnValue(remove);
    remove.where.mockResolvedValue({ rowCount: 0 });
    // Every product is sold by the piece, and by the box of 12.
    products.units.mockResolvedValue([
      { uomId: 'pc', uom: { id: 'pc', name: 'piece' }, factor: 1, source: 'base', price: 2.5 },
      { uomId: 'box', uom: { id: 'box', name: 'box' }, factor: 12, source: 'product', price: 30 },
    ]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: getDrizzleToken(), useValue: db },
        CrudHooksRegistry,
        { provide: ProductsService, useValue: products },
        {
          provide: getStateMachineToken(INVOICE_STATE_MACHINE),
          useValue: stateMachine,
        },
      ],
    }).compile();

    service = module.get(InvoicesService);
  });

  describe('list', () => {
    it('lists invoices that are not deleted, newest first', async () => {
      await expect(service.list()).resolves.toMatchObject({
        items: rows,
        total: 42,
        limit: 20,
        offset: 0,
      });
      const where = and(notDeleted);
      expect(select.from).toHaveBeenCalledWith(invoice);
      // With the customer's name and the sales order's type.
      expect(select.innerJoin).toHaveBeenCalledWith(customer, eq(customer.id, invoice.customerId));
      expect(select.innerJoin).toHaveBeenCalledWith(salesOrder, eq(salesOrder.id, invoice.salesOrderId));
      expect(select.innerJoin).toHaveBeenCalledWith(salesOrderType, eq(salesOrderType.id, salesOrder.typeId));
      expect(select.where).toHaveBeenCalledWith(where);
      expect(db.$count).toHaveBeenCalledWith(invoice, where);
      expect(select.orderBy).toHaveBeenCalledWith(
        desc(invoice.id),
        asc(invoice.id),
      );
    });

    it("names each invoice's customer and sales order (with its type)", async () => {
      const type = { id: 'STD', description: 'Standard' };
      select.offset.mockResolvedValue([
        { id: 1, customer: { id: 3, name: 'Acme' }, salesOrderId: 7, salesOrderType: type },
      ]);

      const { items } = await service.list();

      expect(items).toEqual([
        { id: 1, customer: { id: 3, name: 'Acme' }, salesOrderId: 7, salesOrder: { id: 7, type } },
      ]);
    });

    it('pages and sorts', async () => {
      await service.list({
        limit: 5,
        offset: 10,
        sortBy: 'createdAt',
        sortDirection: 'desc',
      });

      expect(select.orderBy).toHaveBeenCalledWith(
        desc(invoice.createdAt),
        asc(invoice.id),
      );
      expect(select.limit).toHaveBeenCalledWith(5);
      expect(select.offset).toHaveBeenCalledWith(10);
    });
  });

  describe('invoicedPositions', () => {
    it("lists the positions the sales order's live invoices hold", async () => {
      select.orderBy.mockResolvedValue([{ position: 1 }, { position: 3 }]);

      await expect(service.invoicedPositions(12)).resolves.toEqual([1, 3]);

      expect(select.from).toHaveBeenCalledWith(invoiceItem);
      expect(select.innerJoin).toHaveBeenCalledWith(invoice, eq(invoice.id, invoiceItem.invoiceId));
      expect(select.where).toHaveBeenCalledWith(
        and(eq(invoice.salesOrderId, 12), notDeleted, ne(invoice.status, 'cancelled')),
      );
      expect(select.orderBy).toHaveBeenCalledWith(asc(invoiceItem.position));
    });
  });

  describe('get', () => {
    it('returns an invoice that is not deleted, with its users', async () => {
      await expect(service.get(1)).resolves.toEqual({
        ...found,
        nextStatuses: [],
      });

      const options = findFirst.mock.calls[0][0];
      expect(options.where).toEqual({ id: 1, deletedAt: { isNull: true } });
      expect(options.with.createdBy.columns).toEqual({ id: true, name: true, email: true, role: true });
      expect(options.with.updatedBy.columns).toEqual({ id: true, name: true, email: true, role: true });
      expect(options.with.customer.columns).toEqual({ id: true, name: true });
      expect(options.with.salesOrder.columns).toEqual({ id: true });
      // The type's description in the request's language (an extra).
      expect(options.with.salesOrder.with.type.columns).toEqual({ id: true });
      expect(options.with.salesOrder.with.type.extras.description).toBeTypeOf('function');
    });

    it('throws 404 when the invoice does not exist or is deleted', async () => {
      findFirst.mockResolvedValue(undefined);

      await expect(service.get(999)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('inserts the invoice with its creator', async () => {
      await expect(
        service.create(
          body({ customerId: 1, salesOrderId: 1, dueAt: '2026-01-01' }),
          actor('u1'),
        ),
      ).resolves.toEqual({ ...found, nextStatuses: [] });

      const [row] = insert.values.mock.calls[0];
      expect(row).toMatchObject({
        createdById: 'u1',
        updatedById: 'u1',
      });
      // The id the database gave it.
      expect(findFirst.mock.calls[0][0].where.id).toBe(1);
      // No items: nothing else inserted, no status change (born in draft).
      expect(insert.values).toHaveBeenCalledOnce();
      expect(stateMachine.transition).not.toHaveBeenCalled();
    });

    it('prices its items, keeping the prices it is given that match', async () => {
      await service.create(
        body({
          customerId: 1,
          salesOrderId: 1,
          dueAt: '2026-01-01',
          items: [
            { position: 1, productId: 10, quantity: 2, uomId: 'box' },
            { position: 2, productId: 11, quantity: 3 },
          ],
        }),
        actor('u1'),
        { prices: [{ position: 1, productId: 10, quantity: 2, uomId: 'box', price: 55 }] },
      );

      expect(db.insert).toHaveBeenLastCalledWith(invoiceItem);
      expect(insert.values.mock.calls[1][0]).toEqual([
        { invoiceId: 1, position: 1, productId: 10, quantity: 2, uomId: 'box', price: 55 },
        // The base unit when left out; priced from the product: 2.5 × 3.
        { invoiceId: 1, position: 2, productId: 11, quantity: 3, uomId: 'pc', price: 7.5 },
      ]);
    });

    it("writes in the caller's transaction", async () => {
      await service.create(
        body({ customerId: 1, salesOrderId: 1, dueAt: '2026-01-01' }),
        actor('u1'),
        { tx: db as never },
      );

      expect(db.transaction).not.toHaveBeenCalled();
      expect(insert.values).toHaveBeenCalledOnce();
    });
  });

  describe('update', () => {
    it('updates the invoice', async () => {
      await service.update(
        1,
        body({ customerId: 1, salesOrderId: 1, dueAt: '2026-01-01' }),
        actor('u2'),
      );

      expect(update.set.mock.calls[0][0]).toMatchObject({
        updatedById: 'u2',
      });
      expect(update.where).toHaveBeenCalledWith(
        and(eq(invoice.id, 1), notDeleted),
      );
    });

    it('writes the items again, unchanged ones at their price', async () => {
      select.where.mockResolvedValueOnce([
        { position: 1, productId: 10, quantity: 2, uomId: 'box', price: 55 },
      ]);

      await service.update(
        1,
        body({
          customerId: 1,
          salesOrderId: 1,
          dueAt: '2026-01-01',
          items: [{ position: 1, productId: 10, quantity: 2, uomId: 'box' }],
        }),
        actor('u2'),
      );

      expect(db.delete).toHaveBeenCalledWith(invoiceItem);
      expect(remove.where).toHaveBeenCalledWith(eq(invoiceItem.invoiceId, 1));
      expect(insert.values.mock.calls[0][0]).toEqual([
        { invoiceId: 1, position: 1, productId: 10, quantity: 2, uomId: 'box', price: 55 },
      ]);
    });

    it('throws 404 when the invoice is missing', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(
        service.update(
          999,
          body({ customerId: 1, salesOrderId: 1, dueAt: '2026-01-01' }),
          actor('u2'),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('delete', () => {
    it('sets deletedAt instead of deleting the row', async () => {
      await service.delete(1, actor('u3'));

      const values = update.set.mock.calls[0][0];
      expect(values.deletedAt).toBeInstanceOf(Date);
      expect(values.updatedById).toBe('u3');
      expect(update.where).toHaveBeenCalledWith(
        and(eq(invoice.id, 1), notDeleted),
      );
      expect(db.delete).not.toHaveBeenCalled();
    });

    it('throws 404 when the invoice is missing or already deleted', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(service.delete(1, actor('u3'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('data scope', () => {
    const rep = { id: 'rep1', role: 'salesrep' };
    const { invoice: table } = schema;

    it("lists only a sales rep's records", async () => {
      await withUser(rep, () => service.list());

      expect(select.where).toHaveBeenCalledWith(
        and(isNull(table.deletedAt), visibleViaCustomer('rep1', table)),
      );
    });

    it("gets, deletes and changes the status only within a sales rep's scope", async () => {
      await withUser(rep, () => service.get(1));
      expect(findFirst.mock.calls[0][0].where.RAW).toBeTypeOf('function');

      findFirst.mockResolvedValueOnce(undefined);
      await expect(withUser(rep, () => service.changeInvoiceStatus(1, 'sent', {} as never))).rejects.toBeInstanceOf(NotFoundException);
      expect(stateMachine.transition).not.toHaveBeenCalled();
    });

    it("refuses another rep's customer", async () => {
      // seesCustomer finds nothing.
      select.where.mockResolvedValueOnce([]);

      await expect(withUser(rep, () => service.create(body({ customerId: 1, salesOrderId: 1, dueAt: '2026-01-01' }), actor('rep1')))).rejects.toMatchObject({
        status: 400,
      });
      expect(insert.values).not.toHaveBeenCalled();
    });
  });
});
