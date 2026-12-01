import { defineConfig } from 'drizzle-kit';

// The tables of the notifications schema and their migrations. Generate with
// `pnpm dafne db generate @dafne/backend-database-notifications --name x`
// (drizzle-kit, see @dafne/backend-migrator); apply with `pnpm dafne db migrate`.
export default defineConfig({
  out: './migrations',
  schema: ['./src/tables'],
  dialect: 'postgresql',
  schemaFilter: ['notifications'],
  dbCredentials: { url: process.env.DATABASE_URL ?? 'postgres://localhost/dafne' },
});
