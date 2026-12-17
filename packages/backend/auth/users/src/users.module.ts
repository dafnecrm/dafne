import { AuthModule } from '@dafne/backend-auth';
import { ChangelogModule } from '@dafne/backend-changelog';
import { AuthDatabaseModule } from '@dafne/backend-database-auth';
import { Module } from '@nestjs/common';
import { PermissionsVersion } from '@dafne/backend-user-groups/version';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';
import { SecuritySettingsController } from './security-settings.controller.js';

@Module({
  imports: [AuthDatabaseModule, AuthModule, ChangelogModule],
  controllers: [UsersController, SecuritySettingsController],
  // PermissionsVersion: a change to a user's apps drops the cached permissions.
  providers: [UsersService, PermissionsVersion],
  exports: [UsersService],
})
export class UsersModule {}
