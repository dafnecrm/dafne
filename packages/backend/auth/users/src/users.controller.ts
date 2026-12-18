import type { IncomingHttpHeaders } from 'node:http';
import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import { Session, Roles } from '@thallesp/nestjs-better-auth';
import type { UserSession } from '@thallesp/nestjs-better-auth';
import { ZodValidationPipe } from '@dafne/backend-common';
import type { CrudController } from '@dafne/backend-crud';
import { USERS_RESOURCE } from '@dafne/backend-auth';
import { ChangelogService } from '@dafne/backend-changelog';
import {
  ADMIN_ROLES,
  APP_NAME_PATTERN,
  banUserBodySchema,
  createUserBodySchema,
  isSuperAdmin,
  msg,
  listChangesQuerySchema,
  listUserOptionsQuerySchema,
  listUsersQuerySchema,
  setUserAppsBodySchema,
  setUserTwoFactorBodySchema,
  updateUserBodySchema,
  type SetUserAppsBody,
  type SetUserTwoFactorBody,
  type BanUserBody,
  type ChangesList,
  type CreateUserBody,
  type ListChangesQuery,
  type ListUserOptionsQuery,
  type ListUsersQuery,
  type UpdateUserBody,
  type UserOption,
  type UserDetail,
  type UsersList,
} from '@dafne/contracts';
import { UsersService, type CreateUserSource } from './users.service.js';

/** The header a frontend names its app in (its APP_NAME, @dafne/frontend-api). */
export const APP_HEADER = 'x-dafne-app';

/** One value of a request header (the first when repeated). */
const header = (headers: IncomingHttpHeaders, name: string) => {
  const value = headers[name];
  return (Array.isArray(value) ? value[0] : value) || undefined;
};

/**
 * Where a request creating a user comes from: the app it names (ignored
 * unless a valid app name), its Origin and its language.
 */
export function createUserSource(headers: IncomingHttpHeaders): CreateUserSource {
  const app = header(headers, APP_HEADER)?.trim();
  return {
    app: app && APP_NAME_PATTERN.test(app) ? app : undefined,
    origin: header(headers, 'origin'),
    acceptLanguage: header(headers, 'accept-language'),
  };
}

/**
 * Users: list, get, create, update and delete, and their change log, for
 * admins and super-admins (Better Auth's session, in apps/auth/api); `me` is the
 * signed-in user, `options` what a user picker offers (any signed-in user).
 */
@Controller('users')
export class UsersController
  implements
    Pick<
      CrudController<string, ListUsersQuery, UsersList, CreateUserBody, UserDetail>,
      // Not `create`: it takes the request (its app, origin and language), not the CRUD actor.
      'list' | 'get'
    >
{
  constructor(
    private usersService: UsersService,
    private changelog: ChangelogService,
  ) {}

  @Get('me')
  async getProfile(@Session() session: UserSession) {
    return { user: session.user };
  }

  @Get()
  @Roles([...ADMIN_ROLES])
  async list(
    @Query(new ZodValidationPipe(listUsersQuerySchema)) query: ListUsersQuery,
  ): Promise<UsersList> {
    return this.usersService.list(query);
  }

  /**
   * The users a picker offers (ids and names, by name; `groupId` for a
   * group's members). Any signed-in user: no @Roles.
   */
  @Get('options')
  async listOptions(
    @Query(new ZodValidationPipe(listUserOptionsQuerySchema)) query: ListUserOptionsQuery,
  ): Promise<UserOption[]> {
    return this.usersService.listOptions(query);
  }

  /**
   * The apps an admin can give a user (APPS of apps/auth/api). Declared before
   * :id, which would catch it.
   */
  @Get('apps')
  @Roles([...ADMIN_ROLES])
  apps(): string[] {
    return this.usersService.knownApps();
  }

  /** One user as a picker shows them. Declared before :id, which would catch it. */
  @Get('options/:id')
  async getOption(@Param('id') id: string): Promise<UserOption> {
    return this.usersService.getOption(id);
  }

  @Post()
  @Roles([...ADMIN_ROLES])
  async create(
    @Body(new ZodValidationPipe(createUserBodySchema)) body: CreateUserBody,
    // Only the role matters here (Better Auth's session or the CRUD interface's).
    @Session() session: { user: { role?: string | string[] | null } },
    // The app it's created from (x-dafne-app): the only one the user gets,
    // and where the verification link goes. Trusted: only global admins
    // get here, and they can use every app anyway.
    @Req() request: { headers: IncomingHttpHeaders },
  ): Promise<UserDetail> {
    // Only a super-admin grants super-admin (Better Auth's own endpoints
    // are checked by the auth options' superAdminGuard).
    if (isSuperAdmin(body.role) && !isSuperAdmin(session.user.role)) {
      throw new ForbiddenException(msg('users.role.superAdminRequired'));
    }
    return this.usersService.create(body, createUserSource(request.headers));
  }

  /**
   * Replaces a user's names and role (not the email or the password). Only
   * a super-admin grants super-admin or changes a super-admin.
   */
  @Put(':id')
  @Roles([...ADMIN_ROLES])
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateUserBodySchema)) body: UpdateUserBody,
    @Session() session: { user: { role?: string | string[] | null } },
    // Better Auth acts as the admin of this request.
    @Req() request: { headers: IncomingHttpHeaders },
  ): Promise<UserDetail> {
    return this.usersService.update(id, body, session.user.role, fromNodeHeaders(request.headers));
  }

  /**
   * Deletes a user for good (204); banning keeps them. Nobody deletes themselves; only a
   * super-admin deletes a super-admin.
   */
  @Delete(':id')
  @Roles([...ADMIN_ROLES])
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Param('id') id: string,
    @Session() session: { user: { id: string; role?: string | string[] | null } },
    // Better Auth acts as the admin of this request.
    @Req() request: { headers: IncomingHttpHeaders },
  ): Promise<void> {
    await this.usersService.delete(id, session.user, fromNodeHeaders(request.headers));
  }

  /**
   * Bans a user: they can't sign in until unbanned, and their sessions
   * end. Nobody bans themselves; only a super-admin bans a super-admin.
   */
  @Post(':id/ban')
  @Roles([...ADMIN_ROLES])
  @HttpCode(HttpStatus.OK)
  async ban(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(banUserBodySchema)) body: BanUserBody,
    @Session() session: { user: { id: string; role?: string | string[] | null } },
    @Req() request: { headers: IncomingHttpHeaders },
  ): Promise<UserDetail> {
    return this.usersService.ban(id, body, session.user, fromNodeHeaders(request.headers));
  }

  /** Lifts a user's ban (the same checks as ban). */
  @Post(':id/unban')
  @Roles([...ADMIN_ROLES])
  @HttpCode(HttpStatus.OK)
  async unban(
    @Param('id') id: string,
    @Session() session: { user: { id: string; role?: string | string[] | null } },
    @Req() request: { headers: IncomingHttpHeaders },
  ): Promise<UserDetail> {
    return this.usersService.unban(id, session.user, fromNodeHeaders(request.headers));
  }

  /**
   * Sets a user's two-factor authentication: on or off, the channels they
   * may use, whether they may trust a device. Admins may set their own;
   * only a super-admin sets a super-admin's.
   */
  @Put(':id/two-factor')
  @Roles([...ADMIN_ROLES])
  async setTwoFactor(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setUserTwoFactorBodySchema)) body: SetUserTwoFactorBody,
    @Session() session: { user: { id: string; role?: string | string[] | null } },
    @Req() request: { headers: IncomingHttpHeaders },
  ): Promise<UserDetail> {
    return this.usersService.setTwoFactor(id, body, session.user, fromNodeHeaders(request.headers));
  }

  /**
   * Replaces the apps a user can use (app_access), with their role in
   * each. Only a super-admin sets a super-admin's.
   */
  @Put(':id/apps')
  @Roles([...ADMIN_ROLES])
  async setApps(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(setUserAppsBodySchema)) body: SetUserAppsBody,
    @Session() session: { user: { id: string; role?: string | string[] | null } },
  ): Promise<UserDetail> {
    return this.usersService.setApps(id, body, session.user);
  }

  /** Deletes one of a user's passkeys (a lost device), 204. */
  @Delete(':id/passkeys/:passkeyId')
  @Roles([...ADMIN_ROLES])
  @HttpCode(HttpStatus.NO_CONTENT)
  async removePasskey(
    @Param('id') id: string,
    @Param('passkeyId') passkeyId: string,
    @Session() session: { user: { id: string; role?: string | string[] | null } },
  ): Promise<void> {
    await this.usersService.removePasskey(id, passkeyId, session.user);
  }

  /**
   * The changes of a user (Better Auth's writes: profile, email, role,
   * ban, verification, two-factor), newest first. 404 if they don't exist.
   */
  @Get(':id/changes')
  @Roles([...ADMIN_ROLES])
  async changes(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(listChangesQuerySchema)) query: ListChangesQuery,
  ): Promise<ChangesList> {
    await this.usersService.get(id);
    return this.changelog.list(USERS_RESOURCE, id, query);
  }

  /** Declared last so it doesn't catch /users/me. */
  @Get(':id')
  @Roles([...ADMIN_ROLES])
  async get(@Param('id') id: string): Promise<UserDetail> {
    return this.usersService.get(id);
  }
}
