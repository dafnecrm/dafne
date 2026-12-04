import { withLocale } from '@dafne/backend-common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import {
  paymentTermBodySchema,
  type PaymentTermBodyInput,
} from '@dafne/contracts';
import { CrudHooksRegistry, type Actor } from '@dafne/backend-crud';
import { PaymentTermsService } from './payment-terms.service.js';
import { collated, matchesInAnyLanguage, PAYMENT_TERM_TRANSLATIONS, schema, translatedText, translationJoin } from '@dafne/backend-database-core';

/** A signed-in user, as the services get it; only the id matters here. */
const actor = (id: string) => ({ id }) as Actor;

/** A body as the validation pipe hands it to the service. */
const body = (input: PaymentTermBodyInput) =>
  paymentTermBodySchema.parse(input);

const { paymentTerm, paymentTermTranslation } = schema;
const notDeleted = isNull(paymentTerm.deletedAt);

describe('PaymentTermsService', () => {
  let service: PaymentTermsService;
  const rows = [{ id: 'id-1' }];
  // Chainable stand-in for db.select().from().where().orderBy().limit().offset()
  const select = {
    from: vi.fn(),
    leftJoin: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn(),
    offset: vi.fn(),
  };
  // Stand-ins for insert().values().returning() and update().set().where()
  const insert = { values: vi.fn(), returning: vi.fn() };
  const update = { set: vi.fn(), where: vi.fn() };
  const remove = { where: vi.fn() };
  const findFirst = vi.fn();
  const db = {
    transaction: vi.fn(),
    select: vi.fn(),
    $count: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    query: { paymentTerm: { findFirst } },
  };
  const found = { id: 'id-1' };

  beforeEach(async () => {
    vi.resetAllMocks();
    // The transaction runs on the same mock db.
    db.transaction.mockImplementation((run: (tx: typeof db) => unknown) =>
      run(db),
    );
    db.select.mockReturnValue(select);
    select.from.mockReturnValue(select);
    select.leftJoin.mockReturnValue(select);
    db.delete.mockReturnValue(remove);
    remove.where.mockResolvedValue({ rowCount: 0 });
    select.where.mockReturnValue(select);
    select.orderBy.mockReturnValue(select);
    select.limit.mockReturnValue(select);
    select.offset.mockResolvedValue(rows);
    db.$count.mockResolvedValue(42);
    db.insert.mockReturnValue(insert);
    insert.values.mockReturnValue(insert);
    insert.returning.mockResolvedValue([{ id: 'id-1' }]);
    db.update.mockReturnValue(update);
    update.set.mockReturnValue(update);
    update.where.mockResolvedValue({ rowCount: 1 });
    findFirst.mockResolvedValue(found);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentTermsService,
        { provide: getDrizzleToken(), useValue: db },
        CrudHooksRegistry,
      ],
    }).compile();

    service = module.get(PaymentTermsService);
  });

  describe('list', () => {
    it('lists payment terms that are not deleted, newest first', async () => {
      await expect(service.list()).resolves.toEqual({
        items: rows,
        total: 42,
        limit: 20,
        offset: 0,
      });
      const where = and(notDeleted);
      expect(select.from).toHaveBeenCalledWith(paymentTerm);
      expect(select.leftJoin).toHaveBeenCalledWith(
        paymentTermTranslation,
        translationJoin(paymentTerm.id, PAYMENT_TERM_TRANSLATIONS, 'en'),
      );
      expect(select.where).toHaveBeenCalledWith(where);
      expect(db.$count).toHaveBeenCalledWith(paymentTerm, where);
      expect(select.orderBy).toHaveBeenCalledWith(
        desc(paymentTerm.id),
        asc(paymentTerm.id),
      );
    });

    it('pages and sorts', async () => {
      await service.list({
        limit: 5,
        offset: 10,
        sortBy: 'createdAt',
        sortDirection: 'desc',
      });

      expect(select.orderBy).toHaveBeenCalledWith(
        desc(paymentTerm.createdAt),
        asc(paymentTerm.id),
      );
      expect(select.limit).toHaveBeenCalledWith(5);
      expect(select.offset).toHaveBeenCalledWith(10);
    });
  });

  describe('translations', () => {
    it("lists and sorts the descriptions in the request's language", async () => {
      await withLocale('it', () =>
        service.list({ sortBy: 'description', sortDirection: 'asc' }),
      );

      const description = translatedText(
        paymentTermTranslation.description,
        paymentTerm.description,
      );
      expect(db.select.mock.calls[0][0].description).toEqual(description);
      expect(select.leftJoin).toHaveBeenCalledWith(
        paymentTermTranslation,
        translationJoin(paymentTerm.id, PAYMENT_TERM_TRANSLATIONS, 'it'),
      );
      expect(select.orderBy).toHaveBeenCalledWith(
        asc(collated(description, 'it')),
        asc(paymentTerm.id),
      );
    });

    it('filters the description in any language', async () => {
      await service.list({ description: 'days' });

      expect(select.where).toHaveBeenCalledWith(
        and(
          notDeleted,
          matchesInAnyLanguage(
            paymentTerm.id,
            paymentTerm.description,
            PAYMENT_TERM_TRANSLATIONS,
            paymentTermTranslation.description,
            '%days%',
          ),
        ),
      );
    });

    it('replaces the translations on update', async () => {
      await service.update(
        'net30',
        body({
          id: 'net30', description: '30 days', days: 30,
          translations: [{ language: 'it', description: '30 giorni' }],
        }),
        actor('u2'),
      );

      expect(remove.where).toHaveBeenCalledWith(
        eq(paymentTermTranslation.paymentTermId, 'net30'),
      );
      expect(insert.values).toHaveBeenCalledWith([
        { paymentTermId: 'net30', language: 'it', description: '30 giorni' },
      ]);
    });
  });

  describe('get', () => {
    it('returns a payment term that is not deleted, with its users', async () => {
      await expect(service.get('id-1')).resolves.toBe(found);

      const options = findFirst.mock.calls[0][0];
      expect(options.where).toEqual({
        id: 'id-1',
        deletedAt: { isNull: true },
      });
      expect(options.with.createdBy.columns).toEqual({ id: true, name: true, email: true, role: true });
      expect(options.with.updatedBy.columns).toEqual({ id: true, name: true, email: true, role: true });
    });

    it('throws 404 when the payment term does not exist or is deleted', async () => {
      findFirst.mockResolvedValue(undefined);

      await expect(service.get('id-999')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('inserts the payment term with its creator', async () => {
      await expect(
        service.create(
          body({ id: 'Id', description: 'Description', days: 1 }),
          actor('u1'),
        ),
      ).resolves.toBe(found);

      const [row] = insert.values.mock.calls[0];
      expect(row).toMatchObject({
        createdById: 'u1',
        updatedById: 'u1',
      });
      // The id the database gave it.
      expect(findFirst.mock.calls[0][0].where.id).toBe('id-1');
    });
  });

  describe('update', () => {
    it('updates the payment term', async () => {
      await service.update(
        'id-1',
        body({ id: 'Id', description: 'Description', days: 1 }),
        actor('u2'),
      );

      expect(update.set.mock.calls[0][0]).toMatchObject({
        updatedById: 'u2',
      });
      expect(update.where).toHaveBeenCalledWith(
        and(eq(paymentTerm.id, 'id-1'), notDeleted),
      );
    });

    it('throws 404 when the payment term is missing', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(
        service.update(
          'id-999',
          body({ id: 'Id', description: 'Description', days: 1 }),
          actor('u2'),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('delete', () => {
    it('sets deletedAt instead of deleting the row', async () => {
      await service.delete('id-1', actor('u3'));

      const values = update.set.mock.calls[0][0];
      expect(values.deletedAt).toBeInstanceOf(Date);
      expect(values.updatedById).toBe('u3');
      expect(update.where).toHaveBeenCalledWith(
        and(eq(paymentTerm.id, 'id-1'), notDeleted),
      );
      expect(db.delete).not.toHaveBeenCalled();
    });

    it('throws 404 when the payment term is missing or already deleted', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(service.delete('id-1', actor('u3'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
