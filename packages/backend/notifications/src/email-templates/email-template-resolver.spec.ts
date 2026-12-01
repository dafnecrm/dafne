import { emailTemplate } from '@dafne/backend-database-notifications';
import { EmailTemplateResolver } from './email-template-resolver.js';

/** A Drizzle mock: select(…).from(…).where(…).orderBy(…).limit(…) gives `rows`. */
function mockDb(rows: { resendTemplateId: string }[]) {
  const chain = {
    from: vi.fn(),
    where: vi.fn(),
    orderBy: vi.fn(),
    limit: vi.fn().mockResolvedValue(rows),
  };
  chain.from.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  chain.orderBy.mockReturnValue(chain);
  return { db: { select: vi.fn(() => chain) }, chain };
}

describe('EmailTemplateResolver', () => {
  it("gives the first template found: the language's, else the default one's", async () => {
    const { db, chain } = mockDb([{ resendTemplateId: 'quotation-it' }]);
    const resolver = new EmailTemplateResolver(db as never);

    await expect(resolver.templateIdFor('quotation.sent', 'it')).resolves.toBe('quotation-it');
    expect(chain.from).toHaveBeenCalledWith(emailTemplate);
    expect(chain.orderBy).toHaveBeenCalled();
    expect(chain.limit).toHaveBeenCalledWith(1);
  });

  it('gives null when the event has no template', async () => {
    const { db } = mockDb([]);
    const resolver = new EmailTemplateResolver(db as never);

    await expect(resolver.templateIdFor('activity.reminder', 'en')).resolves.toBeNull();
  });
});
