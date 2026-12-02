import type { TaskContext } from '@dafne/backend-tasks';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { QuotationsExpiryTask } from './quotations-expiry.task.js';

function ctx(aborted = false): TaskContext {
  const log = vi.fn().mockResolvedValue(undefined);
  return { signal: { aborted }, log: { debug: log, info: log, warn: log, error: log } } as unknown as TaskContext;
}

describe('QuotationsExpiryTask', () => {
  const where = vi.fn();
  const db = { select: () => ({ from: () => ({ where }) }) };
  const transition = vi.fn();
  const task = new QuotationsExpiryTask(db as never, { transition } as never);

  beforeEach(() => {
    where.mockReset();
    transition.mockReset().mockResolvedValue(undefined);
  });

  it('expires each sent quotation past its validity through the state machine', async () => {
    where.mockResolvedValue([{ id: 1 }, { id: 2 }]);

    await expect(task.run(ctx())).resolves.toEqual({ expired: 2, failed: 0 });
    expect(transition).toHaveBeenCalledWith(1, 'expired');
    expect(transition).toHaveBeenCalledWith(2, 'expired');
  });

  it('picks only sent quotations whose validity ended before today', async () => {
    where.mockResolvedValue([]);

    await task.run(ctx());

    const { sql, params } = new PgDialect().sqlToQuery(where.mock.calls[0][0] as SQL);
    expect(sql).toBe(
      '(("sales"."quotation"."status" = $1) and ("sales"."quotation"."valid_until" < current_date) and (("sales"."quotation"."deleted_at" is null)))',
    );
    expect(params).toEqual(['sent']);
  });

  it('goes on past a quotation that fails, counting it', async () => {
    where.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    transition.mockRejectedValueOnce(new Error('locked'));

    await expect(task.run(ctx())).resolves.toEqual({ expired: 1, failed: 1 });
  });

  it('stops when the run times out', async () => {
    where.mockResolvedValue([{ id: 1 }]);

    await expect(task.run(ctx(true))).resolves.toEqual({ expired: 0, failed: 0 });
    expect(transition).not.toHaveBeenCalled();
  });
});
