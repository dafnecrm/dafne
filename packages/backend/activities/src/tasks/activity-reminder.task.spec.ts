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
  const templateIdFor = vi.fn();
  const settings: Record<string, string | undefined> = {
    EMAIL_TEMPLATE_ACTIVITY_REMINDER: 'tpl_1',
    APP_URL: 'https://sales.example',
  };
  const config = { get: vi.fn((key: string) => settings[key]) };
  const task = new ActivityReminderTask(db as never, { enqueue } as never, { templateIdFor } as never, config as never);
  const due = new Date('2026-12-03T10:00:00.000Z');

  beforeEach(() => {
    findMany.mockReset();
    enqueue.mockReset().mockResolvedValue(true);
    templateIdFor.mockReset().mockResolvedValue(null);
    config.get.mockReset().mockImplementation((key: string) => settings[key]);
  });

  it('uses the email template of the default language, before EMAIL_TEMPLATE_ACTIVITY_REMINDER', async () => {
    templateIdFor.mockResolvedValue('reminder-en');
    findMany.mockResolvedValue([
      { id: 42, name: 'Call', type: 'call', dueDate: due, assignedTo: { email: 'a@b.c', name: 'Ann' } },
    ]);

    await task.run(ctx());

    expect(templateIdFor).toHaveBeenCalledWith('activity.reminder', 'en');
    expect(enqueue).toHaveBeenCalledWith(expect.objectContaining({ templateId: 'reminder-en' }));
  });

  it('fails when there is no template at all', async () => {
    config.get.mockReturnValue(undefined as never);

    await expect(task.run(ctx())).rejects.toThrow('activity.reminder');
    expect(findMany).not.toHaveBeenCalled();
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
      variables: {
        name: 'Ann',
        activity: 'Call',
        type: 'call',
        dueDate: '2026-12-03T10:00:00.000Z',
        loginUrl: 'https://sales.example/auth/sign-in?redirect=/activities/42',
      },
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
