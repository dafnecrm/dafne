/*
 * API contracts shared with the frontend: request schemas (Zod) and
 * response types. Plain Zod only, no Nest or Node code, since the frontend
 * imports this library too.
 *
 * Relative imports here end in .ts, not .js like the rest of the backend:
 * the frontend's bundler (Turbopack) doesn't map .js to .ts.
 */
export * from './common.ts';
export * from './messages/index.ts';
export * from './platform/index.ts';
export * from './auth/index.ts';
export * from './tasks/index.ts';
export * from './notifications/index.ts';
export * from './core/index.ts';
export * from './sales/index.ts';
