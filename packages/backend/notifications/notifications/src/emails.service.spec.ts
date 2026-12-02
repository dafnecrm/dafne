import type { ConfigService } from '@nestjs/config';

const send = vi.fn();
vi.mock('resend', () => ({
  Resend: class {
    emails = { send };
  },
}));

const { EmailSendError, EmailsService } = await import('./emails.service.js');

describe('EmailsService', () => {
  const config = (env: Record<string, string> = {}) =>
    ({ getOrThrow: () => 'key', get: (name: string) => env[name] }) as unknown as ConfigService;
  const service = new EmailsService(config());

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

  it('sends from EMAIL_FROM when set, over the template\'s sender', async () => {
    send.mockResolvedValue({ data: { id: 're_1' }, error: null });
    const withFrom = new EmailsService(config({ EMAIL_FROM: 'Dafne <noreply@example.com>' }));

    await withFrom.sendEmailWithTemplate('a@b.c', 't', {});
    expect(send).toHaveBeenCalledWith(
      { from: 'Dafne <noreply@example.com>', to: 'a@b.c', template: { id: 't', variables: {} }, attachments: undefined },
      undefined,
    );
  });

  it('throws the error Resend returns', async () => {
    send.mockResolvedValue({ data: null, error: { message: 'Too many', statusCode: 429, name: 'rate_limit_exceeded' } });

    const error = await service.sendEmailWithTemplate('a@b.c', 't', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EmailSendError);
    expect(error).toMatchObject({ statusCode: 429, code: 'rate_limit_exceeded', retryable: true });
  });
});
