import { schema, type Database } from '@dafne/backend-database';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, isNull, ilike, type Column, type SQL, or } from 'drizzle-orm';
import {
  CUSTOMER_FILTER_FIELDS,
  type CustomerFilterField,
  type CustomerAddressBody,
  type CustomerBody,
  type CustomerDetail,
  type CustomersList,
  type ListCustomersQuery,
  msg,
} from '@dafne/contracts';
import {
  PostgresErrorCode,
  rethrowPostgresError,
} from '@dafne/backend-common';
import {
  CrudHooksRegistry,
  type Actor,
  type CrudHooks,
  type CrudService,
  type Executor,
  type Transaction,
} from '@dafne/backend-crud';

export const CUSTOMERS_DEFAULT_PAGE_SIZE = 20;

const { customer, customerAddress } = schema;

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id and the keys to other records), with how
 * their query param becomes the column's value; the others contain the text.
 */
const EXACT_FILTERS: Partial<Record<CustomerFilterField, (value: string) => number | string>> = {
  id: Number,
};

/** Customers that haven't been deleted. */
const notDeleted = isNull(customer.deletedAt);

/**
 * Turns the Postgres errors a body can cause into client errors: a taken
 * email (409), an address country that isn't in the countries table or a
 * payment term that doesn't exist (400).
 */
const rethrowConstraint = rethrowPostgresError([
  {
    code: PostgresErrorCode.UNIQUE_VIOLATION,
    constraint: 'customer_email_unique_idx',
    error: () => new ConflictException(msg('customers.email.taken')),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /country_code/,
    error: () =>
      new BadRequestException([
        `addresses: ${msg('customers.addresses.country')}`,
      ]),
  },
  {
    code: PostgresErrorCode.FOREIGN_KEY_VIOLATION,
    constraint: /payment_term_id/,
    error: () =>
      new BadRequestException([
        `paymentTermId: ${msg('customers.paymentTermId.notFound')}`,
      ]),
  },
]);

/** Only the user's ID and name, for "created by" / "updated by". */
const userSummary = { columns: { id: true, name: true } } as const;

@Injectable()
export class CustomersService
  implements
    CrudService<
      number,
      ListCustomersQuery,
      CustomersList,
      CustomerBody,
      CustomerDetail
    >
{
  logger = new Logger(CustomersService.name);

  /** Runs the writes with the hooks registered on `customers`. */
  private readonly hooks: CrudHooks<number, CustomerBody, CustomerDetail>;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    registry: CrudHooksRegistry,
  ) {
    this.hooks = registry.for('customers', { db, load: (id, tx) => this.get(id, tx) });
  }

  /**
   * Lists customers that aren't deleted, paged and sorted, filtered by every
   * field given (AND, each matching text the field contains).
   */
  async list(query: ListCustomersQuery = {}): Promise<CustomersList> {
    const {
      limit = CUSTOMERS_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'id',
      sortDirection = 'desc',
    } = query;
    const { db } = this;
    const filters = CUSTOMER_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const exact = EXACT_FILTERS[field];
      // As a plain Column: eq can't type a union of columns against number | string.
      return [exact ? eq(customer[field] as Column, exact(value)) : ilike(customer[field], `%${escapeLike(value)}%`)];
    });
    const search = query.search?.trim();
    if (search) {
      const pattern = `%${escapeLike(search)}%`;
      // Only a whole number can be an id ("1.5" or "1e3" would break the query or match oddly).
      const id = /^\d+$/.test(search) ? Number(search) : NaN;
      filters.push(
        or(
          Number.isSafeInteger(id) ? eq(customer.id, id) : undefined,
          ilike(customer.name, pattern),
        ) as SQL,
      );
    }

    const where = and(notDeleted, ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [customers, total] = await Promise.all([
      db
        .select({
          id: customer.id,
          type: customer.type,
          name: customer.name,
          email: customer.email,
          phone: customer.phone,
          createdAt: customer.createdAt,
          updatedAt: customer.updatedAt,
        })
        .from(customer)
        .where(where)
        .orderBy(direction(customer[sortBy]), asc(customer.id))
        .limit(limit)
        .offset(offset),
      db.$count(customer, where),
    ]);

    return { items: customers, total, limit, offset };
  }

  /**
   * One customer that isn't deleted, with their addresses and who created
   * and last updated them. Throws 404 otherwise.
   */
  async get(id: number, db: Executor = this.db): Promise<CustomerDetail> {
    const found = await db.query.customer.findFirst({
      where: { id, deletedAt: { isNull: true } },
      columns: { createdById: false, updatedById: false },
      with: {
        addresses: {
          columns: { customerId: false, position: false },
          orderBy: { position: 'asc' },
        },
        createdBy: userSummary,
        updatedBy: userSummary,
      },
    });
    if (!found) {
      throw new NotFoundException(msg('customers.notFound'));
    }
    return found;
  }

  /**
   * Creates a customer and their addresses; `actor` is the creator. Throws 409 if another customer (deleted ones included) has the email.
   */
  async create(
    body: CustomerBody,
    actor: Actor,
  ): Promise<CustomerDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();
    return this.hooks
      .create({ body, actor }, async ({ tx, body }) => {
        const [created] = await tx
          .insert(customer)
          .values({
            type: body.type,
            name: body.name,
            birthDate: body.birthDate,
            fiscalCode: body.fiscalCode,
            vatNumber: body.vatNumber,
            email: body.email,
            phone: body.phone,
            notes: body.notes,
            language: body.language,
            paymentTermId: body.paymentTermId,
            createdAt: now,
            updatedAt: now,
            createdById: actor.id,
            updatedById: actor.id,
          })
          .returning({ id: customer.id });
        await insertAddresses(tx, created.id, body.addresses);
        return created.id;
      })
      .catch(rethrowConstraint);
  }

  /**
   * Replaces a customer's fields and addresses; `actor` is the editor.
   * Throws 404 if the customer doesn't exist or is deleted, 400 if the body
   * changes the type (it's chosen when the customer is created), 409 if
   * another customer has the email.
   */
  async update(
    id: number,
    body: CustomerBody,
    actor: Actor,
  ): Promise<CustomerDetail> {
    return this.hooks
      .update({ id, body, actor }, async ({ tx, body }) => {
        const result = await tx
          .update(customer)
          .set({
            // Same as before: the where below only matches the saved type.
            type: body.type,
            name: body.name,
            birthDate: body.birthDate,
            fiscalCode: body.fiscalCode,
            vatNumber: body.vatNumber,
            email: body.email,
            phone: body.phone,
            notes: body.notes,
            language: body.language,
            paymentTermId: body.paymentTermId,
            updatedById: actor.id,
            // The time of this change.
            updatedAt: new Date(),
          })
          .where(
            and(eq(customer.id, id), notDeleted, eq(customer.type, body.type)),
          );
        if (result.rowCount === 0) {
          // Missing (404), or there with another type (400).
          const found = await tx.query.customer.findFirst({
            where: { id, deletedAt: { isNull: true } },
            columns: { id: true },
          });
          if (!found) {
            throw new NotFoundException(msg('customers.notFound'));
          }
          throw new BadRequestException([
            `type: ${msg('customers.type.locked')}`,
          ]);
        }

        await tx
          .delete(customerAddress)
          .where(eq(customerAddress.customerId, id));
        await insertAddresses(tx, id, body.addresses);
      })
      .catch(rethrowConstraint);
  }

  /**
   * Deletes a customer logically: sets deletedAt, so they disappear from
   * the API but stay in the database. Throws 404 if already deleted.
   */
  async delete(id: number, actor: Actor): Promise<void> {
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(customer)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(customer.id, id), notDeleted));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('customers.notFound'));
      }
    });
  }
}

async function insertAddresses(
  tx: Transaction,
  customerId: number,
  addresses: CustomerAddressBody[],
) {
  if (!addresses.length) {
    return;
  }
  await tx.insert(customerAddress).values(
    addresses.map((address, position) => ({
      customerId,
      position,
      type: address.type,
      street: address.street,
      city: address.city,
      postalCode: address.postalCode,
      region: address.region,
      countryCode: address.countryCode,
    })),
  );
}
