import { emailTemplate } from '@dafne/backend-database-notifications';
import { getDrizzleToken } from '@nestjs/drizzle';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import {
  emailTemplateBodySchema,
  type EmailTemplateBodyInput,
} from '@dafne/contracts';
import { CrudHooksRegistry, type Actor } from '@dafne/backend-crud';
import { EmailTemplatesService } from './email-templates.service.js';

/** A signed-in user, as the services get it; only the id matters here. */
const actor = (id: string) => ({ id }) as Actor;

/** A body as the validation pipe hands it to the service. */
const body = (input: EmailTemplateBodyInput) =>
  emailTemplateBodySchema.parse(input);

const notDeleted = isNull(emailTemplate.deletedAt);

describe('EmailTemplatesService', () => {
  let service: EmailTemplatesService;
  const rows = [{ id: 1 }];
  // Chainable stand-in for db.select().from().where().orderBy().limit().offset(),
  // and for get's db.select().from().leftJoin().leftJoin().where().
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
  const db = {
    transaction: vi.fn(),
    select: vi.fn(),
    $count: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  };
  // A row of get's query, and the detail it becomes.
  const user = {
    createdById: 'u1',
    createdByName: 'Ann',
    createdByEmail: 'ann@example.com',
    createdByRole: 'admin',
    updatedById: null,
    updatedByName: null,
    updatedByEmail: null,
    updatedByRole: null,
  };
  let getRows: object[];
  const found = { id: 1, createdBy: { id: 'u1', name: 'Ann', email: 'ann@example.com', role: 'admin' }, updatedBy: null };

  beforeEach(async () => {
    vi.resetAllMocks();
    // The transaction runs on the same mock db.
    db.transaction.mockImplementation((run: (tx: typeof db) => unknown) =>
      run(db),
    );
    db.select.mockReturnValue(select);
    select.from.mockReturnValue(select);
    select.leftJoin.mockReturnValue(select);
    getRows = [{ id: 1, ...user }];
    // Awaited by get, chained further by list.
    select.where.mockImplementation(() => Object.assign(Promise.resolve(getRows), select));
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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailTemplatesService,
        { provide: getDrizzleToken(), useValue: db },
        CrudHooksRegistry,
      ],
    }).compile();

    service = module.get(EmailTemplatesService);
  });

  describe('list', () => {
    it('lists email templates that are not deleted, newest first', async () => {
      await expect(service.list()).resolves.toEqual({
        items: rows,
        total: 42,
        limit: 20,
        offset: 0,
      });
      const where = and(notDeleted);
      expect(select.from).toHaveBeenCalledWith(emailTemplate);
      expect(select.where).toHaveBeenCalledWith(where);
      expect(db.$count).toHaveBeenCalledWith(emailTemplate, where);
      expect(select.orderBy).toHaveBeenCalledWith(
        desc(emailTemplate.id),
        asc(emailTemplate.id),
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
        desc(emailTemplate.createdAt),
        asc(emailTemplate.id),
      );
      expect(select.limit).toHaveBeenCalledWith(5);
      expect(select.offset).toHaveBeenCalledWith(10);
    });
  });

  describe('get', () => {
    it('returns an email template that is not deleted, with its users', async () => {
      await expect(service.get(1)).resolves.toEqual(found);

      expect(select.leftJoin).toHaveBeenCalledTimes(2);
      expect(select.where).toHaveBeenCalledWith(and(eq(emailTemplate.id, 1), notDeleted));
    });

    it('throws 404 when the email template does not exist or is deleted', async () => {
      getRows = [];

      await expect(service.get(999)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('create', () => {
    it('inserts the email template with its creator', async () => {
      await expect(
        service.create(
          body({
            event: 'quotation.sent',
            language: 'en',
            resendTemplateId: 'Resend template id',
          }),
          actor('u1'),
        ),
      ).resolves.toEqual(found);

      const [row] = insert.values.mock.calls[0];
      expect(row).toMatchObject({
        createdById: 'u1',
        updatedById: 'u1',
      });
      // The id the database gave it.
      expect(select.where).toHaveBeenCalledWith(and(eq(emailTemplate.id, 1), notDeleted));
    });

    it('answers 409 when the event already has a template in the language', async () => {
      insert.returning.mockRejectedValue(
        new Error('insert failed', {
          cause: Object.assign(new Error('duplicate key'), {
            code: '23505',
            constraint: 'email_template_event_language_uq',
          }),
        }),
      );

      await expect(
        service.create(
          body({ event: 'quotation.sent', language: 'it', resendTemplateId: 'tpl-it' }),
          actor('u1'),
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update', () => {
    it('updates the email template', async () => {
      await service.update(
        1,
        body({
          event: 'quotation.sent',
          language: 'en',
          resendTemplateId: 'Resend template id',
        }),
        actor('u2'),
      );

      expect(update.set.mock.calls[0][0]).toMatchObject({
        updatedById: 'u2',
      });
      expect(update.where).toHaveBeenCalledWith(
        and(eq(emailTemplate.id, 1), notDeleted),
      );
    });

    it('throws 404 when the email template is missing', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(
        service.update(
          999,
          body({
            event: 'quotation.sent',
            language: 'en',
            resendTemplateId: 'Resend template id',
          }),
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
        and(eq(emailTemplate.id, 1), notDeleted),
      );
      expect(db.delete).not.toHaveBeenCalled();
    });

    it('throws 404 when the email template is missing or already deleted', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(service.delete(1, actor('u3'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
