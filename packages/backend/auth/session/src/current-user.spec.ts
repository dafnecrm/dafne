import { defer, lastValueFrom } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { CurrentUserInterceptor, currentUser, ownDataUserId, withUser } from './current-user.js';

const http = (user?: { id: string; role?: string | null }) =>
  ({
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

/** A handler that reads the user after an await, like a service does. */
const handler: CallHandler = {
  handle: () =>
    defer(async () => {
      await Promise.resolve();
      return { user: currentUser(), own: ownDataUserId() };
    }),
};

describe('currentUser', () => {
  it('is null outside a request', () => {
    expect(currentUser()).toBeNull();
    expect(ownDataUserId()).toBeNull();
  });

  it('is the one withUser sets', async () => {
    await expect(
      withUser({ id: 'u1', role: 'salesrep' }, async () => {
        await Promise.resolve();
        return ownDataUserId();
      }),
    ).resolves.toBe('u1');
  });

  it('scopes only own-data roles', () => {
    expect(withUser({ id: 'u1', role: 'user' }, ownDataUserId)).toBeNull();
    expect(withUser({ id: 'u1', role: 'admin,salesrep' }, ownDataUserId)).toBeNull();
  });
});

describe('CurrentUserInterceptor', () => {
  const interceptor = new CurrentUserInterceptor();

  it("runs the handler as the request's user", async () => {
    await expect(
      lastValueFrom(interceptor.intercept(http({ id: 'u1', role: 'salesrep' }), handler)),
    ).resolves.toEqual({ user: { id: 'u1', role: 'salesrep' }, own: 'u1' });
  });

  it('has no user on an anonymous request', async () => {
    await expect(lastValueFrom(interceptor.intercept(http(), handler))).resolves.toEqual({
      user: null,
      own: null,
    });
  });
});
