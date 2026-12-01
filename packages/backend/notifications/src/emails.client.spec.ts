import { EmailsClient, emailJobId } from './emails.client.js';

const email = { key: 'activities.reminder/42/2026-12-03', to: 'a@b.c', templateId: 't', variables: {} };

/**
 * A Drizzle mock: insert(…).values(…).onConflictDoNothing(…).returning(…)
 * gives `inserted`, update(…).set(…).where(…).returning(…) gives `updated`.
 */
function mockDb(inserted: { id: number }[], updated: { id: number }[] = []) {
  const returning = vi.fn().mockResolvedValue(inserted);
  const values = vi.fn(() => ({ onConflictDoNothing: () => ({ returning }) }));
  const where = vi.fn().mockResolvedValue(undefined);
  const set = vi.fn(() => ({ where: () => ({ returning: vi.fn().mockResolvedValue(updated) }) }));
  return {
    db: { insert: vi.fn(() => ({ values })), delete: vi.fn(() => ({ where })), update: vi.fn(() => ({ set })) },
    values,
    where,
    set,
  };
}

/** A BullMQ queue mock; `state` is the key's job's, none when undefined. */
function mockQueue(state?: string) {
  const remove = vi.fn().mockResolvedValue(undefined);
  const job = state ? { getState: vi.fn().mockResolvedValue(state), remove } : undefined;
  return { add: vi.fn().mockResolvedValue(undefined), getJob: vi.fn().mockResolvedValue(job), remove };
}

describe('EmailsClient', () => {
  it('records the key, then queues the email with it as the job id', async () => {
    const { db, values } = mockDb([{ id: 1 }]);
    const add = vi.fn().mockResolvedValue(undefined);
    const client = new EmailsClient(db as never, { add, getJob: vi.fn().mockResolvedValue(undefined) } as never);

    await expect(client.enqueue(email)).resolves.toBe(true);

    expect(values).toHaveBeenCalledWith({ key: email.key, templateId: 't' });
    expect(add).toHaveBeenCalledWith('email', email, { jobId: 'email/activities.reminder/42/2026-12-03' });
  });

  it('skips a key enqueued before', async () => {
    const { db } = mockDb([]);
    const add = vi.fn();
    const client = new EmailsClient(db as never, { add, getJob: vi.fn().mockResolvedValue(undefined) } as never);

    await expect(client.enqueue(email)).resolves.toBe(false);
    expect(add).not.toHaveBeenCalled();
  });

  it('frees the key when the queue refuses the job', async () => {
    const { db, where } = mockDb([{ id: 7 }]);
    const add = vi.fn().mockRejectedValue(new Error('redis down'));
    const client = new EmailsClient(db as never, { add, getJob: vi.fn().mockResolvedValue(undefined) } as never);

    await expect(client.enqueue(email)).rejects.toThrow('redis down');
    expect(db.delete).toHaveBeenCalled();
    expect(where).toHaveBeenCalled();
  });

  it("in a caller's transaction: the row is its own, delayed to let it commit", async () => {
    const { db } = mockDb([]);
    const tx = mockDb([{ id: 3 }]);
    const add = vi.fn().mockRejectedValueOnce(new Error('redis down')).mockResolvedValue(undefined);
    const client = new EmailsClient(db as never, { add, getJob: vi.fn().mockResolvedValue(undefined) } as never);

    // A failure leaves the row to the caller's rollback.
    await expect(client.enqueue(email, { tx: tx.db as never })).rejects.toThrow('redis down');
    expect(db.delete).not.toHaveBeenCalled();

    await expect(client.enqueue(email, { tx: tx.db as never })).resolves.toBe(true);
    expect(db.insert).not.toHaveBeenCalled();
    expect(add).toHaveBeenLastCalledWith('email', email, { jobId: emailJobId(email.key), delay: 2000 });
  });

  it('replaces a finished job left by an earlier row of the key', async () => {
    const { db } = mockDb([{ id: 1 }]);
    const queue = mockQueue('failed');
    const client = new EmailsClient(db as never, queue as never);

    await expect(client.enqueue(email)).resolves.toBe(true);
    expect(queue.remove).toHaveBeenCalled();
    expect(queue.add).toHaveBeenCalled();
  });

  describe('a key enqueued before', () => {
    it('is queued again, with the new data, when its job failed', async () => {
      const { db, set } = mockDb([], [{ id: 5 }]);
      const queue = mockQueue('failed');
      const client = new EmailsClient(db as never, queue as never);

      await expect(client.enqueue(email)).resolves.toBe(true);
      expect(queue.remove).toHaveBeenCalled();
      expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: 'queued', attempts: 0, error: null }));
      expect(queue.add).toHaveBeenCalledWith('email', email, { jobId: emailJobId(email.key) });
    });

    it('is queued again when its job is gone', async () => {
      const { db } = mockDb([], [{ id: 5 }]);
      const queue = mockQueue();
      const client = new EmailsClient(db as never, queue as never);

      await expect(client.enqueue(email)).resolves.toBe(true);
      expect(queue.add).toHaveBeenCalled();
    });

    it('is skipped when already sent', async () => {
      const { db } = mockDb([], []);
      const queue = mockQueue();
      const client = new EmailsClient(db as never, queue as never);

      await expect(client.enqueue(email)).resolves.toBe(false);
      expect(queue.add).not.toHaveBeenCalled();
    });

    it('is skipped while its job is on its way', async () => {
      const { db } = mockDb([], [{ id: 5 }]);
      const queue = mockQueue('delayed');
      const client = new EmailsClient(db as never, queue as never);

      await expect(client.enqueue(email)).resolves.toBe(false);
      expect(db.update).not.toHaveBeenCalled();
      expect(queue.remove).not.toHaveBeenCalled();
    });

    it("is skipped in a caller's transaction", async () => {
      const { db } = mockDb([]);
      const tx = mockDb([], [{ id: 5 }]);
      const queue = mockQueue('failed');
      const client = new EmailsClient(db as never, queue as never);

      await expect(client.enqueue(email, { tx: tx.db as never })).resolves.toBe(false);
      expect(queue.getJob).not.toHaveBeenCalled();
    });
  });

  it("turns ':' into '/', which BullMQ refuses in custom ids", () => {
    expect(emailJobId('a:1:2026-12-03T10:00:00.000Z')).toBe('email/a/1/2026-12-03T10/00/00.000Z');
  });
});
