import { Body, Controller, Get, Put } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { Roles, Session } from '@thallesp/nestjs-better-auth';
import { ZodValidationPipe } from '@dafne/backend-common';
import { getSecuritySettings, saveSecuritySettings } from '@dafne/backend-auth';
import type { AuthDatabase } from '@dafne/backend-database-auth';
import {
  ADMIN_ROLES,
  securitySettingsSchema,
  type SecuritySettings,
  type SecuritySettingsBody,
} from '@dafne/contracts';

/**
 * The sign-in's security settings (docs/auth-two-factor.md), for global
 * admins: how long an emailed sign-in code is valid. A change applies to
 * the next code sent.
 */
@Controller('security-settings')
export class SecuritySettingsController {
  constructor(@InjectDrizzle() private readonly db: AuthDatabase) {}

  @Get()
  @Roles([...ADMIN_ROLES])
  async get(): Promise<SecuritySettings> {
    return getSecuritySettings(this.db);
  }

  @Put()
  @Roles([...ADMIN_ROLES])
  async update(
    @Body(new ZodValidationPipe(securitySettingsSchema)) body: SecuritySettingsBody,
    @Session() session: { user: { id: string } },
  ): Promise<SecuritySettings> {
    return saveSecuritySettings(this.db, body, session.user.id);
  }
}
