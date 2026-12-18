import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, isNull } from 'drizzle-orm';
import {
  msg,
  type GroupPermissions,
  type GroupPermissionsBody,
  type Permission,
} from '@dafne/contracts';
import { PermissionCatalog } from './permission-catalog.js';
import { PermissionsService } from './permissions.service.js';
import type { TransactionOf } from '@dafne/backend-database';
import {
  userGroup,
  userGroupPermission,
  type AuthDatabase,
  type authDatabaseRelations,
} from '@dafne/backend-database-auth';
import { SESSION_OPTIONS, type SessionOptions } from '@dafne/backend-session';

type Executor = AuthDatabase | TransactionOf<typeof authDatabaseRelations>;

/**
 * What each group (auth.user_group, shared by every app) can do in this
 * app: its rows of auth.user_group_permission (the app of
 * SessionModule.forRoot). The groups themselves and their members are
 * apps/auth/api's.
 */
@Injectable()
export class GroupPermissionsService {
  constructor(
    @InjectDrizzle() private readonly db: AuthDatabase,
    private readonly permissions: PermissionsService,
    @Inject(SESSION_OPTIONS) private readonly session: SessionOptions,
    private readonly catalog: PermissionCatalog,
  ) {}

  /** This app's rows of a group. */
  private ofGroup(groupId: number) {
    return and(eq(userGroupPermission.groupId, groupId), eq(userGroupPermission.app, this.session.app));
  }

  /** 404 unless the group exists and isn't deleted. */
  private async assertGroup(db: Executor, groupId: number) {
    const [found] = await db
      .select({ id: userGroup.id })
      .from(userGroup)
      .where(and(eq(userGroup.id, groupId), isNull(userGroup.deletedAt)));
    if (!found) {
      throw new NotFoundException(msg('userGroups.notFound'));
    }
  }

  /** The permissions of a group, sorted. 404 if the group doesn't exist. */
  async get(groupId: number, db: Executor = this.db): Promise<GroupPermissions> {
    await this.assertGroup(db, groupId);
    const rows = await db
      .select({ permission: userGroupPermission.permission })
      .from(userGroupPermission)
      .where(this.ofGroup(groupId))
      .orderBy(asc(userGroupPermission.permission));
    return { groupId, permissions: rows.map((row) => row.permission as Permission) };
  }

  /**
   * Replaces a group's permissions. 404 if the group doesn't exist, 400 for
   * one this app doesn't check (PermissionCatalog: another app's subject).
   */
  async replace(groupId: number, body: GroupPermissionsBody): Promise<GroupPermissions> {
    if (!body.permissions.every((permission) => this.catalog.has(permission))) {
      throw new BadRequestException(msg('permissions.unknown'));
    }
    const saved = await this.db.transaction(async (tx) => {
      await this.assertGroup(tx, groupId);
      await tx.delete(userGroupPermission).where(this.ofGroup(groupId));
      if (body.permissions.length) {
        await tx
          .insert(userGroupPermission)
          .values(body.permissions.map((permission) => ({ groupId, app: this.session.app, permission })));
      }
      return this.get(groupId, tx);
    });
    await this.permissions.invalidate();
    return saved;
  }
}
