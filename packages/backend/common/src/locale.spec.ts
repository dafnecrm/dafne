import { of, lastValueFrom, defer } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { currentLocale, LocaleInterceptor, withLocale } from './locale.js';

const http = (language?: string) =>
  ({
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ headers: { 'accept-language': language } }) }),
  }) as unknown as ExecutionContext;

/** A handler that reads the locale after an await, like a service does. */
const handler: CallHandler = {
  handle: () =>
    defer(async () => {
      await Promise.resolve();
      return currentLocale();
    }),
};

describe('currentLocale', () => {
  it('is the default language outside a request', () => {
    expect(currentLocale()).toBe('en');
  });

  it('is the one withLocale sets', async () => {
    await expect(
      withLocale('it', async () => {
        await Promise.resolve();
        return currentLocale();
      }),
    ).resolves.toBe('it');
  });
});

describe('LocaleInterceptor', () => {
  const interceptor = new LocaleInterceptor();

  it("runs the handler in the request's language", async () => {
    await expect(lastValueFrom(interceptor.intercept(http('it-IT,en;q=0.5'), handler))).resolves.toBe('it');
  });

  it('falls back to the default language', async () => {
    await expect(lastValueFrom(interceptor.intercept(http('fr'), handler))).resolves.toBe('en');
    await expect(lastValueFrom(interceptor.intercept(http(), handler))).resolves.toBe('en');
  });

  it('leaves other contexts alone', async () => {
    const rpc = { getType: () => 'rpc' } as unknown as ExecutionContext;
    await expect(lastValueFrom(interceptor.intercept(rpc, { handle: () => of('x') }))).resolves.toBe('x');
  });
});
