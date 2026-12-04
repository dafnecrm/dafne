import { PostgresErrorCode, rethrowPostgresError } from '@dafne/backend-common';
import { user } from '@dafne/backend-database-auth';
import { emailTemplate } from '@dafne/backend-database-notifications';
import { InjectDrizzle } from '@nestjs/drizzle';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import {
  and,
  asc,
  desc,
  eq,
  isNull,
  ilike,
  type Column,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  EMAIL_TEMPLATE_FILTER_FIELDS,
  type EmailTemplateFilterField,
  type EmailTemplateBody,
  type EmailTemplateDetail,
  type EmailTemplatesList,
  type ListEmailTemplatesQuery,
  msg,
} from '@dafne/contracts';
import { CrudHooksRegistry, type Actor, type CrudHooks, type CrudService } from '@dafne/backend-crud';
import type { AnyDatabase, AnyExecutor } from '@dafne/backend-database';

export const EMAIL_TEMPLATES_DEFAULT_PAGE_SIZE = 20;

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id and the keys to other records), with how
 * their query param becomes the column's value; the others contain the text.
 */
const EXACT_FILTERS: Partial<
  Record<EmailTemplateFilterField, (value: string) => number | string>
> = {
  id: Number,
  event: String,
  language: String,
};

/** Email templates that haven't been deleted. */
const notDeleted = isNull(emailTemplate.deletedAt);

const createdBy = alias(user, 'created_by');
const updatedBy = alias(user, 'updated_by');

/** A user's id and name, or null when there's none (or since removed). */
const userOrNull = (
  id: string | null,
  name: string | null,
  email: string | null,
  role: string | null,
) => (id && name !== null && email !== null ? { id, name, email, role } : null);

/** A second template for the same event and language becomes a 409. */
const rethrowDuplicate = rethrowPostgresError([
  {
    code: PostgresErrorCode.UNIQUE_VIOLATION,
    constraint: 'email_template_event_language_uq',
    error: () => new ConflictException(msg('emailTemplates.duplicate')),
  },
]);

@Injectable()
export class EmailTemplatesService implements CrudService<
  number,
  ListEmailTemplatesQuery,
  EmailTemplatesList,
  EmailTemplateBody,
  EmailTemplateDetail
> {
  /** Runs the writes with the hooks registered on `email-templates`. */
  private readonly hooks: CrudHooks<
    number,
    EmailTemplateBody,
    EmailTemplateDetail
  >;

  constructor(
    @InjectDrizzle() private readonly db: AnyDatabase,
    registry: CrudHooksRegistry,
  ) {
    this.hooks = registry.for('email-templates', {
      db,
      load: (id, tx) => this.get(id, tx),
    });
  }

  /**
   * Lists email templates that aren't deleted, paged and sorted, filtered by
   * every field given (AND, each matching text the field contains).
   */
  async list(query: ListEmailTemplatesQuery = {}): Promise<EmailTemplatesList> {
    const {
      limit = EMAIL_TEMPLATES_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'id',
      sortDirection = 'desc',
    } = query;
    const { db } = this;
    const filters = EMAIL_TEMPLATE_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const exact = EXACT_FILTERS[field];
      // As a plain Column: eq can't type a union of columns against number | string.
      return [
        exact
          ? eq(emailTemplate[field] as Column, exact(value))
          : ilike(emailTemplate[field], `%${escapeLike(value)}%`),
      ];
    });
    const where = and(notDeleted, ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [emailTemplates, total] = await Promise.all([
      db
        .select({
          id: emailTemplate.id,
          event: emailTemplate.event,
          language: emailTemplate.language,
          resendTemplateId: emailTemplate.resendTemplateId,
          description: emailTemplate.description,
          createdAt: emailTemplate.createdAt,
          updatedAt: emailTemplate.updatedAt,
        })
        .from(emailTemplate)
        .where(where)
        .orderBy(direction(emailTemplate[sortBy]), asc(emailTemplate.id))
        .limit(limit)
        .offset(offset),
      db.$count(emailTemplate, where),
    ]);

    return { items: emailTemplates, total, limit, offset };
  }

  /**
   * One email template that isn't deleted, with who created and last
   * updated it. Throws 404 otherwise.
   */
  async get(id: number, db: AnyExecutor = this.db): Promise<EmailTemplateDetail> {
    const [found] = await db
      .select({
        id: emailTemplate.id,
        event: emailTemplate.event,
        language: emailTemplate.language,
        resendTemplateId: emailTemplate.resendTemplateId,
        description: emailTemplate.description,
        createdAt: emailTemplate.createdAt,
        updatedAt: emailTemplate.updatedAt,
        deletedAt: emailTemplate.deletedAt,
        createdById: createdBy.id,
        createdByName: createdBy.name,
        createdByEmail: createdBy.email,
        createdByRole: createdBy.role,
        updatedById: updatedBy.id,
        updatedByName: updatedBy.name,
        updatedByEmail: updatedBy.email,
        updatedByRole: updatedBy.role,
      })
      .from(emailTemplate)
      .leftJoin(createdBy, eq(createdBy.id, emailTemplate.createdById))
      .leftJoin(updatedBy, eq(updatedBy.id, emailTemplate.updatedById))
      .where(and(eq(emailTemplate.id, id), notDeleted));
    if (!found) {
      throw new NotFoundException(msg('emailTemplates.notFound'));
    }
    const {
      createdById,
      createdByName,
      createdByEmail,
      createdByRole,
      updatedById,
      updatedByName,
      updatedByEmail,
      updatedByRole,
      ...template
    } = found;
    return {
      ...template,
      createdBy: userOrNull(createdById, createdByName, createdByEmail, createdByRole),
      updatedBy: userOrNull(updatedById, updatedByName, updatedByEmail, updatedByRole),
    };
  }

  /**
   * Creates an email template; `actor` is the creator. Runs the hooks registered on
   * `email-templates` (CrudHooksModule.forFeature), in one transaction.
   */
  async create(
    body: EmailTemplateBody,
    actor: Actor,
  ): Promise<EmailTemplateDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();
    return this.hooks.create({ body, actor }, async ({ tx, body }) => {
      // The id is serial: the database picks it.
      const [{ id }] = await tx
        .insert(emailTemplate)
        .values({
          event: body.event,
          language: body.language,
          resendTemplateId: body.resendTemplateId,
          description: body.description,
          createdAt: now,
          updatedAt: now,
          createdById: actor.id,
          updatedById: actor.id,
        })
        .returning({ id: emailTemplate.id })
        .catch(rethrowDuplicate);
      return id;
    });
  }

  /**
   * Replaces an email template's fields; `actor` is the editor. Throws 404
   * if the email template doesn't exist or is deleted.
   */
  async update(
    id: number,
    body: EmailTemplateBody,
    actor: Actor,
  ): Promise<EmailTemplateDetail> {
    return this.hooks.update({ id, body, actor }, async ({ tx, body }) => {
      const result = await tx
        .update(emailTemplate)
        .set({
          event: body.event,
          language: body.language,
          resendTemplateId: body.resendTemplateId,
          description: body.description,
          updatedById: actor.id,
          // The time of this change.
          updatedAt: new Date(),
        })
        .where(and(eq(emailTemplate.id, id), notDeleted))
        .catch(rethrowDuplicate);
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('emailTemplates.notFound'));
      }
    });
  }

  /**
   * Deletes an email template logically: sets deletedAt, so it disappears
   * from the API but stays in the database. Throws 404 if already deleted.
   */
  async delete(id: number, actor: Actor): Promise<void> {
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(emailTemplate)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(emailTemplate.id, id), notDeleted));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('emailTemplates.notFound'));
      }
    });
  }
}
