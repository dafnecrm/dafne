import { type DynamicModule, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import type { TablesRelationalConfig } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { postgresUrl } from '@dafne/backend-database-auth';

export interface DatabaseModuleOptions {
  /**
   * The relations of every table the app queries: its schema package's
   * (e.g. `relations` of @dafne/backend-database-sales, which holds core's
   * and auth's too).
   */
  relations: TablesRelationalConfig;
}

/**
 * The app's Postgres database (`DATABASE_URL`, the app's role), through
 * @nestjs/drizzle: global, so the libs inject it with
 * `@InjectDrizzle() private readonly db: Database` (their schema package's
 * type) without importing this module. The app imports it once:
 * `DatabaseModule.forRoot({ relations })`. The pool closes on shutdown.
 *
 * It doesn't migrate: @dafne/backend-migrator applies the migrations of
 * every schema, in one order, before the apps start (`pnpm dafne db
 * migrate`; `dafne dev` runs it first).
 */
@Module({})
export class DatabaseModule {
  static forRoot({ relations }: DatabaseModuleOptions): DynamicModule {
    return {
      module: DatabaseModule,
      imports: [
        DrizzleModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            db: drizzle({
              connection: postgresUrl(config.getOrThrow<string>('DATABASE_URL')),
              relations,
            }),
          }),
        }),
      ],
    };
  }
}
