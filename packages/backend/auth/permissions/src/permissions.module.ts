import { PermissionsVersion } from '@dafne/backend-user-groups/version';
import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { AbilityGuard } from './can.decorator.js';
import { GroupPermissionsController } from './group-permissions.controller.js';
import { GroupPermissionsService } from './group-permissions.service.js';
import { PermissionCatalog } from './permission-catalog.js';
import { PermissionsController } from './permissions.controller.js';
import { PermissionsService } from './permissions.service.js';

/**
 * What the user groups (shared, apps/auth/api) can do in this app, and what the
 * signed-in user can (/me/permissions). What they can be given here
 * (/permissions) are the subjects of its @Can() routes (PermissionCatalog).
 * A lib whose controllers use @Can() imports this module (it provides
 * AbilityGuard). Needs the app's global CacheModule, shared with
 * apps/auth/api (Redis).
 */
@Module({
  imports: [DiscoveryModule],
  controllers: [GroupPermissionsController, PermissionsController],
  providers: [PermissionsService, GroupPermissionsService, PermissionCatalog, PermissionsVersion, AbilityGuard],
  exports: [PermissionsService, AbilityGuard],
})
export class PermissionsModule {}
