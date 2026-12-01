import type { ConfigService } from '@nestjs/config';

const send = vi.fn();
vi.mock('resend', () => ({
  Resend: class {
    emails = { send };
  },
}));

const { EmailSendError, EmailsService } = await import('./emails.service.js');

describe('EmailsService', () => {
  const service = new EmailsService({ getOrThrow: () => 'key' } as unknown as ConfigService);

  beforeEach(() => {
    send.mockReset();
  });

  it("returns Resend's id, passing the idempotency key", async () => {
    send.mockResolvedValue({ data: { id: 're_1' }, error: null });

    await expect(service.sendEmailWithTemplate('a@b.c', 't', { x: '1' }, undefined, 'k')).resolves.toBe('re_1');
    expect(send).toHaveBeenCalledWith(
      { to: 'a@b.c', template: { id: 't', variables: { x: '1' } }, attachments: undefined },
      { idempotencyKey: 'k' },
    );
  });

  it('throws the error Resend returns', async () => {
    send.mockResolvedValue({ data: null, error: { message: 'Too many', statusCode: 429, name: 'rate_limit_exceeded' } });

    const error = await service.sendEmailWithTemplate('a@b.c', 't', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EmailSendError);
    expect(error).toMatchObject({ statusCode: 429, code: 'rate_limit_exceeded', retryable: true });
  });
});
