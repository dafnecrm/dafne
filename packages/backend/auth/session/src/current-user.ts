import { AsyncLocalStorage } from 'node:async_hooks';
import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { seesOnlyOwnData } from '@dafne/contracts';
import { Observable } from 'rxjs';
import type { SessionUser } from './session.types.js';

/** Only what the data scope needs of a user. */
export type CurrentUser = Pick<SessionUser, 'id' | 'role'>;

const storage = new AsyncLocalStorage<CurrentUser | null>();

/**
 * The signed-in user of the current request (set by CurrentUserInterceptor),
 * or of the `withUser` around the call; null outside both (e.g. a scheduled
 * task, or an anonymous route).
 */
export function currentUser(): CurrentUser | null {
  return storage.getStore() ?? null;
}

/** Runs `fn` with `user` as currentUser() (e.g. in tests, or acting for someone). */
export function withUser<T>(user: CurrentUser | null, fn: () => T): T {
  return storage.run(user, fn);
}

/**
 * The current user's id when they see only their own sales records
 * (OWN_DATA_ROLES, not an admin), else null: services add their data
 * scope (`@dafne/backend-database`'s scope.ts) only when it's set.
 */
export function ownDataUserId(): string | null {
  const user = currentUser();
  return user && seesOnlyOwnData(user.role) ? user.id : null;
}

/**
 * Makes the request's signed-in user (set by SessionGuard, which runs
 * before interceptors) currentUser() for its handler. Register it in the
 * app (`{ provide: APP_INTERCEPTOR, useClass: CurrentUserInterceptor }`).
 * HTTP requests only.
 */
@Injectable()
export class CurrentUserInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const request = context.switchToHttp().getRequest<{ user?: SessionUser }>();
    const user = request.user ? { id: request.user.id, role: request.user.role } : null;
    // Subscribe inside the store, so every await of the handler sees it.
    return new Observable((subscriber) =>
      storage.run(user, () => next.handle().subscribe(subscriber)),
    );
  }
}
