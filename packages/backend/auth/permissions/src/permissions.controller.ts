import { Controller, Get } from '@nestjs/common';
import { Roles, Session, type UserSession } from '@dafne/backend-session';
import type { AppPermissions, MyPermissions } from '@dafne/contracts';
import { PermissionCatalog } from './permission-catalog.js';
import { PermissionsService } from './permissions.service.js';

/**
 * What the groups can be given in this app (admins: the permissions grid of
 * the group's form), and what the signed-in user can do (the frontend hides
 * what they can't).
 */
@Controller()
export class PermissionsController {
  constructor(
    private readonly permissions: PermissionsService,
    private readonly catalog: PermissionCatalog,
  ) {}

  @Roles(['admin'])
  @Get('permissions')
  catalogOf(): AppPermissions {
    return { permissions: this.catalog.permissions() };
  }

  @Get('me/permissions')
  mine(@Session() session: UserSession): Promise<MyPermissions> {
    return this.permissions.of(session.user);
  }
}
