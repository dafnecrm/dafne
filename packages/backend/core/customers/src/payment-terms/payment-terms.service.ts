import { InjectDrizzle } from '@nestjs/drizzle';
import { currentLocale, PostgresErrorCode, rethrowPostgresError } from '@dafne/backend-common';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import {
  and,
  asc,
  desc,
  eq,
  isNull,
  ilike,
  or,
  type SQL,
} from 'drizzle-orm';
import {
  PAYMENT_TERM_FILTER_FIELDS,
  type PaymentTermFilterField,
  type PaymentTermBody,
  type PaymentTermDetail,
  type PaymentTermTranslationBody,
  type PaymentTermsList,
  type ListPaymentTermsQuery,
  msg,
} from '@dafne/contracts';
import { CrudHooksRegistry, type Actor, type CrudHooks, type CrudService } from '@dafne/backend-crud';
import { PAYMENT_TERMS_RESOURCE } from './payment-term.changelog.js';
import { collated, matchesInAnyLanguage, PAYMENT_TERM_TRANSLATIONS, schema, translatedText, translationJoin, type Database, type Executor, type Transaction } from '@dafne/backend-database-core';

export const PAYMENT_TERMS_DEFAULT_PAGE_SIZE = 20;

const { paymentTerm, paymentTermTranslation } = schema;

/** The description in the request's language, its own without a translation. */
const localizedDescription = translatedText(paymentTermTranslation.description, paymentTerm.description);

/** Records whose description, in any language, matches the ILIKE `pattern`. */
const descriptionMatches = (pattern: string) =>
  matchesInAnyLanguage(
    paymentTerm.id,
    paymentTerm.description,
    PAYMENT_TERM_TRANSLATIONS,
    paymentTermTranslation.description,
    pattern,
  );

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id, the active flag), with the condition
 * their query param becomes; the others contain the text.
 */
const EXACT_FILTERS: Partial<
  Record<PaymentTermFilterField, (value: string) => SQL | undefined>
> = {
  id: (value) => eq(paymentTerm.id, value),
  // "true" | "false" (the contract checks it): ILIKE doesn't work on a
  // boolean. A NULL active counts as active (the column defaults to true).
  active: (value) =>
    value === 'true'
      ? or(eq(paymentTerm.active, true), isNull(paymentTerm.active))
      : eq(paymentTerm.active, false),
};

/** Payment terms that haven't been deleted. */
const notDeleted = isNull(paymentTerm.deletedAt);

/** A taken id (the client picks it) becomes a 409. */
const rethrowTakenId = rethrowPostgresError([
  {
    code: PostgresErrorCode.UNIQUE_VIOLATION,
    constraint: 'payment_term_pkey',
    error: () => new ConflictException(msg('paymentTerms.id.taken')),
  },
]);

/** The user's ID, name, email and role, for "created by" / "updated by". */
const userSummary = { columns: { id: true, name: true, email: true, role: true } } as const;

@Injectable()
export class PaymentTermsService implements CrudService<
  string,
  ListPaymentTermsQuery,
  PaymentTermsList,
  PaymentTermBody,
  PaymentTermDetail
> {
  /** Runs the writes with the hooks registered on `payment-terms`. */
  private readonly hooks: CrudHooks<string, PaymentTermBody, PaymentTermDetail>;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    registry: CrudHooksRegistry,
  ) {
    this.hooks = registry.for(PAYMENT_TERMS_RESOURCE, {
      db,
      load: (id, tx) => this.get(id, tx),
    });
  }

  /**
   * Lists payment terms that aren't deleted, paged and sorted, filtered by
   * every field given (AND, each matching text the field contains).
   */
  async list(query: ListPaymentTermsQuery = {}): Promise<PaymentTermsList> {
    const {
      limit = PAYMENT_TERMS_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'id',
      sortDirection = 'desc',
    } = query;
    const { db } = this;
    const locale = currentLocale();
    const filters = PAYMENT_TERM_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      if (field === 'description') {
        return [descriptionMatches(`%${escapeLike(value)}%`)];
      }
      const exact = EXACT_FILTERS[field];
      const condition = exact
        ? exact(value)
        : ilike(paymentTerm[field], `%${escapeLike(value)}%`);
      return condition ? [condition] : [];
    });
    const where = and(notDeleted, ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [paymentTerms, total] = await Promise.all([
      db
        .select({
          id: paymentTerm.id,
          description: localizedDescription,
          days: paymentTerm.days,
          active: paymentTerm.active,
          createdAt: paymentTerm.createdAt,
          updatedAt: paymentTerm.updatedAt,
        })
        .from(paymentTerm)
        .leftJoin(paymentTermTranslation, translationJoin(paymentTerm.id, PAYMENT_TERM_TRANSLATIONS, locale))
        .where(where)
        .orderBy(
          direction(
            sortBy === 'description' ? collated(localizedDescription, locale) : paymentTerm[sortBy],
          ),
          asc(paymentTerm.id),
        )
        .limit(limit)
        .offset(offset),
      db.$count(paymentTerm, where),
    ]);

    return { items: paymentTerms, total, limit, offset };
  }

  /**
   * One payment term that isn't deleted, with who created and last
   * updated it. Throws 404 otherwise.
   */
  async get(id: string, db: Executor = this.db): Promise<PaymentTermDetail> {
    const found = await db.query.paymentTerm.findFirst({
      where: { id, deletedAt: { isNull: true } },
      columns: { createdById: false, updatedById: false },
      with: {
        createdBy: userSummary,
        updatedBy: userSummary,
        translations: {
          columns: { language: true, description: true },
          orderBy: { language: 'asc' },
        },
      },
    });
    if (!found) {
      throw new NotFoundException(msg('paymentTerms.notFound'));
    }
    return found;
  }

  /**
   * Creates a payment term; `actor` is the creator. Runs the hooks registered on
   * `payment-terms` (CrudHooksModule.forFeature), in one transaction.
   */
  async create(
    body: PaymentTermBody,
    actor: Actor,
  ): Promise<PaymentTermDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();
    return this.hooks.create({ body, actor }, async ({ tx, body }) => {
      // The id is the body's: the client picks it (409 when taken).
      const [{ id }] = await tx
        .insert(paymentTerm)
        .values({
          id: body.id,
          description: body.description,
          days: body.days,
          active: body.active,
          createdAt: now,
          updatedAt: now,
          createdById: actor.id,
          updatedById: actor.id,
        })
        .returning({ id: paymentTerm.id })
        .catch(rethrowTakenId);
      await this.replaceTranslations(tx, id, body.translations);
      return id;
    });
  }

  /**
   * Replaces a payment term's fields; `actor` is the editor. Throws 404
   * if the payment term doesn't exist or is deleted.
   */
  async update(
    id: string,
    body: PaymentTermBody,
    actor: Actor,
  ): Promise<PaymentTermDetail> {
    return this.hooks.update({ id, body, actor }, async ({ tx, body }) => {
      const result = await tx
        .update(paymentTerm)
        .set({
          description: body.description,
          days: body.days,
          active: body.active,
          updatedById: actor.id,
          // The time of this change.
          updatedAt: new Date(),
        })
        .where(and(eq(paymentTerm.id, id), notDeleted));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('paymentTerms.notFound'));
      }
      await this.replaceTranslations(tx, id, body.translations);
    });
  }

  /** Replaces the translations of a record's description. */
  private async replaceTranslations(
    tx: Transaction,
    id: string,
    translations: PaymentTermTranslationBody[],
  ): Promise<void> {
    await tx.delete(paymentTermTranslation).where(eq(paymentTermTranslation.paymentTermId, id));
    if (translations.length) {
      await tx
        .insert(paymentTermTranslation)
        .values(translations.map((translation) => ({ paymentTermId: id, ...translation })));
    }
  }

  /**
   * Deletes a payment term logically: sets deletedAt, so it disappears
   * from the API but stays in the database. Throws 404 if already deleted.
   */
  async delete(id: string, actor: Actor): Promise<void> {
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(paymentTerm)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(paymentTerm.id, id), notDeleted));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('paymentTerms.notFound'));
      }
    });
  }
}
