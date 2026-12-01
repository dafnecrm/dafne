import type { TaskContext } from '@dafne/backend-tasks';
import { DEFAULT_RETENTION_DAYS, EmailsCleanupTask } from './emails-cleanup.task.js';

function ctx(): TaskContext {
  const log = vi.fn().mockResolvedValue(undefined);
  return { signal: { aborted: false }, log: { debug: log, info: log, warn: log, error: log } } as unknown as TaskContext;
}

describe('EmailsCleanupTask', () => {
  const stale = vi.fn();
  const set = vi.fn();
  const failWhere = vi.fn().mockResolvedValue(undefined);
  const deleteWhere = vi.fn();
  const db = {
    select: () => ({ from: () => ({ where: stale }) }),
    update: vi.fn(() => ({ set })),
    delete: vi.fn(() => ({ where: deleteWhere })),
  };
  const getJob = vi.fn();
  const config = { get: vi.fn() };
  const task = new EmailsCleanupTask(db as never, { getJob } as never, config as never);

  beforeEach(() => {
    vi.clearAllMocks();
    set.mockReturnValue({ where: failWhere });
    deleteWhere.mockResolvedValue({ rowCount: 4 });
    config.get.mockReturnValue(undefined);
  });

  it('fails the stale queued emails whose job is gone, and deletes the old ones', async () => {
    stale.mockResolvedValue([
      { id: 1, key: 'a/1' },
      { id: 2, key: 'a/2' },
    ]);
    getJob.mockImplementation(async (id: string) => (id === 'email/a/1' ? undefined : { id }));

    await expect(task.run(ctx())).resolves.toEqual({ lost: 1, deleted: 4 });
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed', error: 'Job lost' }));
    expect(db.delete).toHaveBeenCalled();
  });

  it('fails nothing when every stale email still has its job', async () => {
    stale.mockResolvedValue([{ id: 1, key: 'a/1' }]);
    getJob.mockResolvedValue({ id: 'email/a/1' });

    await expect(task.run(ctx())).resolves.toEqual({ lost: 0, deleted: 4 });
    expect(db.update).not.toHaveBeenCalled();
  });

  it(`keeps ${DEFAULT_RETENTION_DAYS} days unless NOTIFICATIONS_RETENTION_DAYS says`, async () => {
    stale.mockResolvedValue([]);
    config.get.mockReturnValue('7');
    const log = ctx();

    await task.run(log);

    expect(log.log.info).toHaveBeenCalledWith('Deleted the emails older than 7 days');
  });
});
