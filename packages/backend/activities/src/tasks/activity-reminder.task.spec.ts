import type { TaskContext } from '@dafne/backend-tasks';
import { REMINDER_DAYS_AHEAD, ActivityReminderTask } from './activity-reminder.task.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function ctx(aborted = false): TaskContext {
  const log = vi.fn().mockResolvedValue(undefined);
  return { signal: { aborted }, log: { debug: log, info: log, warn: log, error: log } } as unknown as TaskContext;
}

describe('ActivityReminderTask', () => {
  const findMany = vi.fn();
  const enqueue = vi.fn();
  const db = { query: { activity: { findMany } } };
  const config = { getOrThrow: vi.fn(() => 'tpl_1') };
  const task = new ActivityReminderTask(db as never, { enqueue } as never, config as never);
  const due = new Date('2026-12-03T10:00:00.000Z');

  beforeEach(() => {
    findMany.mockReset();
    enqueue.mockReset().mockResolvedValue(true);
  });

  it('looks one day long, two days ahead: consecutive daily runs never overlap', async () => {
    findMany.mockResolvedValue([]);
    const now = Date.now();

    await task.run(ctx());

    const { dueDate } = findMany.mock.calls[0][0].where;
    expect(dueDate.lt.getTime() - dueDate.gte.getTime()).toBe(DAY_MS);
    expect(dueDate.gte.getTime() - now).toBeGreaterThanOrEqual(REMINDER_DAYS_AHEAD * DAY_MS);
  });

  it('enqueues one email per assignee, keyed by activity and due date', async () => {
    findMany.mockResolvedValue([
      { id: 42, name: 'Call', type: 'call', dueDate: due, assignedTo: { email: 'a@b.c', name: 'Ann' } },
      { id: 43, name: 'Meet', type: 'meeting', dueDate: due, assignedTo: null },
    ]);

    await expect(task.run(ctx())).resolves.toEqual({ found: 2, enqueued: 1 });
    expect(enqueue).toHaveBeenCalledWith({
      key: 'activities.reminder/42/2026-12-03T10:00:00.000Z',
      to: 'a@b.c',
      templateId: 'tpl_1',
      variables: { name: 'Ann', activity: 'Call', type: 'call', dueDate: '2026-12-03T10:00:00.000Z' },
    });
  });

  it('counts only the emails actually queued (keys seen before are skipped)', async () => {
    findMany.mockResolvedValue([
      { id: 42, name: 'Call', type: 'call', dueDate: due, assignedTo: { email: 'a@b.c', name: 'Ann' } },
    ]);
    enqueue.mockResolvedValue(false);

    await expect(task.run(ctx())).resolves.toEqual({ found: 1, enqueued: 0 });
  });

  it('stops when the run times out', async () => {
    findMany.mockResolvedValue([
      { id: 42, name: 'Call', type: 'call', dueDate: due, assignedTo: { email: 'a@b.c', name: 'Ann' } },
    ]);

    await expect(task.run(ctx(true))).resolves.toEqual({ found: 1, enqueued: 0 });
    expect(enqueue).not.toHaveBeenCalled();
  });
});
