import { UnrecoverableError } from 'bullmq';
import { EmailSendError, type EmailsService } from './emails.service.js';
import { EmailNotCommittedError, EmailsWorker } from './emails.worker.js';

const attachments = [{ filename: 'q.pdf', content: 'cGRm' }];
const job = (attemptsMade = 0, attempts = 6) =>
  ({
    attemptsMade,
    opts: { attempts },
    data: { key: 'k/1', to: 'a@b.c', templateId: 't', variables: { name: 'A' }, attachments },
  }) as never;

describe('EmailsWorker', () => {
  const send = vi.fn();
  const set = vi.fn();
  const rows = vi.fn();
  const db = {
    select: () => ({ from: () => ({ where: rows }) }),
    update: vi.fn(() => ({ set })),
  };
  const worker = new EmailsWorker(db as never, { sendEmailWithTemplate: send } as unknown as EmailsService);

  beforeEach(() => {
    send.mockReset();
    rows.mockReset().mockResolvedValue([{ status: 'queued' }]);
    set.mockReset().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
  });

  it('sends the email and its attachments, the key as idempotency key, and records it sent', async () => {
    send.mockResolvedValue('re_1');

    await expect(worker.process(job(1))).resolves.toBe('re_1');
    expect(send).toHaveBeenCalledWith('a@b.c', 't', { name: 'A' }, attachments, 'k/1');
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'sent', attempts: 2, resendId: 're_1', error: null }),
    );
  });

  it('waits for the transaction of an email whose row is not there yet', async () => {
    rows.mockResolvedValue([]);

    await expect(worker.process(job())).rejects.toBeInstanceOf(EmailNotCommittedError);
    expect(send).not.toHaveBeenCalled();
  });

  it('drops it at the last attempt: its transaction rolled back', async () => {
    rows.mockResolvedValue([]);

    await expect(worker.process(job(5, 6))).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it('never sends an email twice', async () => {
    rows.mockResolvedValue([{ status: 'sent' }]);

    await expect(worker.process(job())).resolves.toBeUndefined();
    expect(send).not.toHaveBeenCalled();
  });

  it.each([429, 500, null])('rethrows a retryable error (%s), still queued', async (status) => {
    const error = new EmailSendError('nope', status, 'x');
    send.mockRejectedValue(error);

    await expect(worker.process(job())).rejects.toBe(error);
    expect(set).toHaveBeenCalledWith({ attempts: 1, error: 'nope' });
  });

  it('records the last attempt failed', async () => {
    send.mockRejectedValue(new Error('socket hang up'));

    await expect(worker.process(job(5, 6))).rejects.toThrow('socket hang up');
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed', attempts: 6 }));
  });

  it('fails at once when Resend refuses the email (4xx)', async () => {
    send.mockRejectedValue(new EmailSendError('bad template', 422, 'validation_error'));

    await expect(worker.process(job())).rejects.toBeInstanceOf(UnrecoverableError);
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed', attempts: 1, error: 'bad template' }));
  });
});
