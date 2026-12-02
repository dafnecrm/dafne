import { AsyncLocalStorage } from 'node:async_hooks';
import {
  Injectable,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import type { ContractLocale } from '@dafne/contracts';
import { Observable } from 'rxjs';
import { DEFAULT_LOCALE, localeFrom } from './i18n.js';

const storage = new AsyncLocalStorage<ContractLocale>();

/**
 * The language of the current request (its Accept-Language, set by
 * LocaleInterceptor), or of the `withLocale` around the call; the default
 * one outside both (e.g. a scheduled task). Services read it to return
 * translated labels without taking it as a parameter.
 */
export function currentLocale(): ContractLocale {
  return storage.getStore() ?? DEFAULT_LOCALE;
}

/**
 * Runs `fn` with `locale` as currentLocale(), e.g. a document in its
 * customer's language whatever the user's one.
 */
export function withLocale<T>(locale: ContractLocale, fn: () => T): T {
  return storage.run(locale, fn);
}

/**
 * Makes the request's language (Accept-Language) currentLocale() for its
 * handler. Register it in the app (`{ provide: APP_INTERCEPTOR, useClass:
 * LocaleInterceptor }`). HTTP requests only.
 */
@Injectable()
export class LocaleInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }
    const request = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string | string[] | undefined> }>();
    const header = request.headers['accept-language'];
    const locale = localeFrom(Array.isArray(header) ? header.join(',') : header);
    // The handler runs when the observable is subscribed: subscribe inside
    // the store, so every await of the handler sees it.
    return new Observable((subscriber) =>
      storage.run(locale, () => next.handle().subscribe(subscriber)),
    );
  }
}
