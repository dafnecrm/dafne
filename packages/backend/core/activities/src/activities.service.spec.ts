import { getDrizzleToken } from '@nestjs/drizzle';
import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { and, asc, desc, eq, isNull, ilike, ne } from 'drizzle-orm';
import { activityBodySchema, type ActivityBodyInput } from '@dafne/contracts';
import { ActivitiesService } from './activities.service.js';
import { CrudHooksRegistry, type Actor } from '@dafne/backend-crud';
import { getStateMachineToken } from '@dafne/backend-fsm';
import { ACTIVITY_STATE_MACHINE } from './activity.states.js';
import { withUser } from '@dafne/backend-session';
import { schema, visibleActivity } from '@dafne/backend-database-core';

/** A signed-in user, as the services get it; only the id matters here. */
const actor = (id: string) => ({ id }) as Actor;

/** A body as the validation pipe hands it to the service. */
const body = (input: ActivityBodyInput) => activityBodySchema.parse(input);

const { activity } = schema;
const notDeleted = isNull(activity.deletedAt);
// Closed activities can't be edited.
const notClosed = ne(activity.status, 'closed');

describe('ActivitiesService', () => {
  let service: ActivitiesService;
  const rows = [{ id: 1, name: 'Acme' }];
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
  const findFirst = vi.fn();
  const db = {
    transaction: vi.fn(),
    select: vi.fn(),
    $count: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    query: { activity: { findFirst } },
  };
  const found = { id: 1, name: 'Acme', status: 'open' };
  /** What get answers for `found`: with the statuses an open activity can move to. */
  const detail = { ...found, nextStatuses: ['closed'] };
  const stateMachine = { transition: vi.fn(), nextStatuses: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    // The transaction runs on the same mock db.
    db.transaction.mockImplementation((run: (tx: typeof db) => unknown) => run(db));
    db.select.mockReturnValue(select);
    select.from.mockReturnValue(select);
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
    stateMachine.nextStatuses.mockReturnValue(['closed']);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivitiesService,
        { provide: getDrizzleToken(), useValue: db },
        CrudHooksRegistry,
        { provide: getStateMachineToken(ACTIVITY_STATE_MACHINE), useValue: stateMachine },
      ],
    }).compile();

    service = module.get(ActivitiesService);
  });

  describe('list', () => {
    it('lists activities that are not deleted, newest first', async () => {
      await expect(service.list()).resolves.toEqual({
        items: rows,
        total: 42,
        limit: 20,
        offset: 0,
      });
      const where = and(notDeleted);
      expect(select.from).toHaveBeenCalledWith(activity);
      expect(select.where).toHaveBeenCalledWith(where);
      expect(db.$count).toHaveBeenCalledWith(activity, where);
      expect(select.orderBy).toHaveBeenCalledWith(
        desc(activity.id),
        asc(activity.id),
      );
    });

    it('filters with contains, escaping LIKE wildcards', async () => {
      await service.list({ name: '50%_a' });

      expect(select.where).toHaveBeenCalledWith(
        and(notDeleted, ilike(activity.name, '%50\\%\\_a%')),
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
        desc(activity.createdAt),
        asc(activity.id),
      );
      expect(select.limit).toHaveBeenCalledWith(5);
      expect(select.offset).toHaveBeenCalledWith(10);
    });
  });

  describe('get', () => {
    it('returns a activity that is not deleted, with its users and next statuses', async () => {
      await expect(service.get(1)).resolves.toEqual(detail);
      expect(stateMachine.nextStatuses).toHaveBeenCalledWith('open');

      const options = findFirst.mock.calls[0][0];
      expect(options.where).toEqual({ id: 1, deletedAt: { isNull: true } });
      expect(options.with.createdBy.columns).toEqual({ id: true, name: true, email: true, role: true });
      expect(options.with.updatedBy.columns).toEqual({ id: true, name: true, email: true, role: true });
    });

    it('throws 404 when the activity does not exist or is deleted', async () => {
      findFirst.mockResolvedValue(undefined);

      await expect(service.get(999)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('inserts the activity with its creator', async () => {
      await expect(
        service.create(body({ name: 'Acme', type: 'email' }), actor('u1')),
      ).resolves.toEqual(detail);

      const [row] = insert.values.mock.calls[0];
      expect(row).toMatchObject({
        name: 'Acme',
        createdById: 'u1',
        updatedById: 'u1',
      });
      expect(findFirst.mock.calls[0][0].where.id).toBe(1);
      expect(stateMachine.transition).not.toHaveBeenCalled();
    });

    it('closes it through the state machine, in the same transaction', async () => {
      const u1 = actor('u1');
      await service.create(body({ name: 'Acme', type: 'email', status: 'closed' }), u1);

      expect(stateMachine.transition).toHaveBeenCalledWith(1, 'closed', { tx: db, user: u1 });
      // Never written with the fields: born open.
      expect(insert.values.mock.calls[0][0]).not.toHaveProperty('status');
    });
  });

  describe('update', () => {
    it('updates the activity', async () => {
      await service.update(
        1,
        body({ name: 'Acme Inc', type: 'email' }),
        actor('u2'),
      );

      expect(update.set.mock.calls[0][0]).toMatchObject({
        name: 'Acme Inc',
        updatedById: 'u2',
      });
      expect(update.where).toHaveBeenCalledWith(
        and(eq(activity.id, 1), notDeleted, notClosed),
      );
    });

    it('reopens before writing the fields (a closed activity is not edited)', async () => {
      const u2 = actor('u2');
      const order: string[] = [];
      stateMachine.transition.mockImplementation(async () => order.push('transition'));
      update.where.mockImplementation(async () => {
        order.push('update');
        return { rowCount: 1 };
      });

      await service.update(1, body({ name: 'X', type: 'email', status: 'open' }), u2);

      expect(stateMachine.transition).toHaveBeenCalledWith(1, 'open', { tx: db, user: u2 });
      expect(order).toEqual(['transition', 'update']);
    });

    it('closes after writing the fields', async () => {
      const u2 = actor('u2');
      const order: string[] = [];
      stateMachine.transition.mockImplementation(async () => order.push('transition'));
      update.where.mockImplementation(async () => {
        order.push('update');
        return { rowCount: 1 };
      });

      await service.update(1, body({ name: 'X', type: 'email', status: 'closed' }), u2);

      expect(stateMachine.transition).toHaveBeenCalledWith(1, 'closed', { tx: db, user: u2 });
      expect(order).toEqual(['update', 'transition']);
    });

    it('throws 404 when the activity is missing', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(
        service.update(999, body({ name: 'X', type: 'email' }), actor('u2')),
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
        and(eq(activity.id, 1), notDeleted),
      );
      expect(db.delete).not.toHaveBeenCalled();
    });

    it('throws 404 when the activity is missing or already deleted', async () => {
      update.where.mockResolvedValue({ rowCount: 0 });

      await expect(service.delete(1, actor('u3'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('changeActivityStatus', () => {
    it('moves it through the state machine and returns it', async () => {
      const user = actor('u4');
      await expect(service.changeActivityStatus(1, 'closed', user)).resolves.toEqual(detail);
      expect(stateMachine.transition).toHaveBeenCalledWith(1, 'closed', { user });
    });

    it('lets the state machine refuse', async () => {
      stateMachine.transition.mockRejectedValue(new NotFoundException());
      await expect(service.changeActivityStatus(1, 'open', actor('u4'))).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('nextStatuses', () => {
    it('answers the statuses the state machine allows after the given one', () => {
      stateMachine.nextStatuses.mockReturnValue(['closed']);
      expect(service.nextStatuses('open')).toEqual(['closed']);
      expect(stateMachine.nextStatuses).toHaveBeenCalledWith('open');
    });
  });

  describe('data scope', () => {
    const rep = { id: 'rep1', role: 'salesrep' };
    const { activity } = schema;

    it("lists only a sales rep's activities", async () => {
      await withUser(rep, () => service.list());

      expect(select.where).toHaveBeenCalledWith(
        and(isNull(activity.deletedAt), visibleActivity('rep1', activity)),
      );
    });

    it("gets, changes and deletes only within a sales rep's scope", async () => {
      await withUser(rep, () => service.get(1));
      expect(findFirst.mock.calls[0][0].where.RAW).toBeTypeOf('function');

      await withUser(rep, () => service.delete(1, actor('rep1')));
      expect(update.where).toHaveBeenCalledWith(
        and(eq(activity.id, 1), isNull(activity.deletedAt), visibleActivity('rep1', activity)),
      );
    });

    it('checks the scope before a status change', async () => {
      findFirst.mockResolvedValueOnce(undefined);

      await expect(
        withUser(rep, () => service.changeActivityStatus(1, 'closed', actor('rep1') as never)),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(stateMachine.transition).not.toHaveBeenCalled();
    });
  });
});
