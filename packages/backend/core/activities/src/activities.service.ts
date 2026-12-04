import { InjectDrizzle } from '@nestjs/drizzle';
import { Injectable, NotFoundException } from '@nestjs/common';
import {
  and,
  asc,
  desc,
  eq,
  isNull,
  ilike,
  ne,
  type Column,
  type SQL,
} from 'drizzle-orm';
import {
  ACTIVITY_FILTER_FIELDS,
  type ActivityFilterField,
  type ActivityBody,
  type ActivityDetail,
  type ActivitiesList,
  type ListActivitiesQuery,
  type ActivityStatus,
  msg,
} from '@dafne/contracts';
import { CrudHooksRegistry, type Actor, type CrudHooks, type CrudService } from '@dafne/backend-crud';
import { InjectStateMachine, type StateMachine } from '@dafne/backend-fsm';
import { ownDataUserId, type SessionUser } from '@dafne/backend-session';
import { ACTIVITIES_RESOURCE } from './activity.changelog.js';
import { ACTIVITY_STATE_MACHINE } from './activity.states.js';
import { schema, visibleActivity, type Database, type Executor } from '@dafne/backend-database-core';

export const ACTIVITIES_DEFAULT_PAGE_SIZE = 20;

const { activity, user, customer } = schema;

/** Escapes LIKE wildcards so the value is matched literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/**
 * Filters matched exactly (the id and the keys to other records), with how
 * their query param becomes the column's value; the others contain the text.
 */
const EXACT_FILTERS: Partial<
  Record<ActivityFilterField, (value: string) => number | string>
> = {
  id: Number,
  completedById: String,
  customerId: Number,
  assignedToId: String,
};

/** Activities that haven't been deleted. */
const notDeleted = isNull(activity.deletedAt);
const notClosed = ne(activity.status, 'closed');

/**
 * The activities the current user may see (all of them, unless they see
 * only their own: docs/architecture.md, "Data scope").
 */
const scope = () => {
  const me = ownDataUserId();
  return me ? visibleActivity(me, activity) : undefined;
};

/** The same, for a relational query's `where` (nothing when unscoped). */
const rawScope = () => {
  const me = ownDataUserId();
  return me ? { RAW: (t: typeof activity) => visibleActivity(me, t) } : {};
};

/** The user's ID, name, email and role, for "created by" / "updated by". */
const userSummary = { columns: { id: true, name: true, email: true, role: true } } as const;

@Injectable()
export class ActivitiesService
  implements
  CrudService<
    number,
    ListActivitiesQuery,
    ActivitiesList,
    ActivityBody,
    ActivityDetail
  > {
  /** Runs the writes with the hooks registered on `activities`. */
  private readonly hooks: CrudHooks<number, ActivityBody, ActivityDetail>;

  constructor(
    @InjectDrizzle() private readonly db: Database,
    registry: CrudHooksRegistry,
    @InjectStateMachine(ACTIVITY_STATE_MACHINE)
    private readonly stateMachine: StateMachine<ActivityStatus, number>,
  ) {
    this.hooks = registry.for(ACTIVITIES_RESOURCE, { db, load: (id, tx) => this.get(id, tx) });
  }

  /**
   * Lists activities that aren't deleted, paged and sorted, filtered by
   * every field given (AND, each matching text the field contains).
   */
  async list(
    query: ListActivitiesQuery = {},
  ): Promise<ActivitiesList> {
    const {
      limit = ACTIVITIES_DEFAULT_PAGE_SIZE,
      offset = 0,
      sortBy = 'id',
      sortDirection = 'desc',
    } = query;
    const { db } = this;
    const filters = ACTIVITY_FILTER_FIELDS.flatMap((field) => {
      const value = query[field]?.trim();
      if (!value) {
        return [];
      }
      const exact = EXACT_FILTERS[field];
      // As a plain Column: eq can't type a union of columns against number | string.
      return [
        exact
          ? eq(activity[field] as Column, exact(value))
          : ilike(activity[field], `%${escapeLike(value)}%`),
      ];
    });
    const where = and(notDeleted, scope(), ...filters) as SQL;
    const direction = sortDirection === 'asc' ? asc : desc;

    const [activities, total] = await Promise.all([
      db
        .select({
          id: activity.id,
          name: activity.name,
          type: activity.type,
          dueDate: activity.dueDate,
          completedAt: activity.completedAt,
          completedById: activity.completedById,
          customerId: activity.customerId,
          customer: {
            name: customer.name
          },
          assignedToId: activity.assignedToId,
          assignedTo: {
            id: user.id,
            name: user.name,
            role: user.role,
            email: user.email
          },
          status: activity.status,
          createdAt: activity.createdAt,
          updatedAt: activity.updatedAt,
        })
        .from(activity)
        .leftJoin(user, eq(activity.assignedToId, user.id))
        .leftJoin(customer, eq(activity.customerId, customer.id))
        .where(where)
        .orderBy(direction(activity[sortBy]), asc(activity.id))
        .limit(limit)
        .offset(offset),
      db.$count(activity, where),
    ]);

    return { items: activities, total, limit, offset };
  }

  /**
   * One activity that isn't deleted, with who created and last updated
   * it and the statuses it can move to. Throws 404 otherwise.
   */
  async get(id: number, db: Executor = this.db): Promise<ActivityDetail> {
    const found = await db.query.activity.findFirst({
      columns: { createdById: false, updatedById: false },
      where: { id, deletedAt: { isNull: true }, ...rawScope() },
      with: {
        createdBy: userSummary,
        updatedBy: userSummary,
        assignedTo: userSummary,
        completedBy: userSummary,
        customer: { columns: { name: true } }
      },
    });
    if (!found) {
      throw new NotFoundException(msg('activities.notFound'));
    }
    return { ...found, nextStatuses: this.nextStatuses(found.status) };
  }

  /**
   * Creates an activity; `actor` is the creator. It's born open: another
   * `status` goes through the state machine, in the same transaction.
   */
  async create(
    body: ActivityBody,
    actor: Actor,
  ): Promise<ActivityDetail> {
    // One instant for both: createdAt and updatedAt start equal.
    const now = new Date();
    return this.hooks.create({ body, actor }, async ({ tx, body }) => {
      const [{ id }] = await tx
        .insert(activity)
        .values({
          name: body.name,
          type: body.type,
          dueDate: body.dueDate,
          notes: body.notes,
          customerId: body.customerId,
          assignedToId: body.assignedToId,
          createdAt: now,
          updatedAt: now,
          createdById: actor.id,
          updatedById: actor.id,
        })
        .returning({ id: activity.id });
      if (body.status) {
        await this.stateMachine.transition(id, body.status, { tx, user: actor });
      }
      return id;
    });
  }

  /**
   * Replaces an activity's fields; `actor` is the editor. A closed
   * activity isn't edited, so a `status` that reopens it moves first and
   * one that closes it moves last, both through the state machine in the
   * same transaction. Throws 404 if the activity doesn't exist, is
   * deleted or stays closed.
   */
  async update(
    id: number,
    body: ActivityBody,
    actor: Actor,
  ): Promise<ActivityDetail> {
    return this.hooks.update({ id, body, actor }, async ({ tx, body }) => {
      if (body.status === 'open') {
        // Not a reopen of an activity outside the user's scope (404).
        await this.get(id, tx);
        await this.stateMachine.transition(id, 'open', { tx, user: actor });
      }
      const result = await tx
        .update(activity)
        .set({
          name: body.name,
          type: body.type,
          dueDate: body.dueDate,
          notes: body.notes,
          customerId: body.customerId,
          assignedToId: body.assignedToId,
          updatedById: actor.id,
          // The time of this change.
          updatedAt: new Date(),
        })
        .where(and(eq(activity.id, id), notDeleted, notClosed, scope()));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('activities.notFound'));
      }
      if (body.status === 'closed') {
        await this.stateMachine.transition(id, 'closed', { tx, user: actor });
      }
    });
  }

  /**
   * Deletes a activity logically: sets deletedAt, so it disappears
   * from the API but stays in the database. Throws 404 if already deleted.
   */
  async delete(id: number, actor: Actor): Promise<void> {
    await this.hooks.delete({ id, actor }, async ({ tx }) => {
      const now = new Date();
      const result = await tx
        .update(activity)
        .set({ deletedAt: now, updatedAt: now, updatedById: actor.id })
        .where(and(eq(activity.id, id), notDeleted, scope()));
      if (result.rowCount === 0) {
        throw new NotFoundException(msg('activities.notFound'));
      }
    });
  }

  /**
   * Moves an activity to `status` through its state machine; `user` is
   * the editor. Throws 404 if it doesn't exist or is deleted, 400 if the
   * status can't follow the current one, 403 if a guard says no.
   */
  async changeActivityStatus(
    id: number,
    status: ActivityStatus,
    user: SessionUser,
  ): Promise<ActivityDetail> {
    // 404 outside the user's scope: the state machine reads by id only.
    await this.get(id);
    await this.stateMachine.transition(id, status, { user });
    return this.get(id);
  }

  /** The statuses an activity in `status` can move to (see ACTIVITY_STATES). */
  nextStatuses(status: ActivityStatus): ActivityStatus[] {
    return this.stateMachine.nextStatuses(status);
  }
}
