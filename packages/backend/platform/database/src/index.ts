/*
 * The database every app shares, schema-agnostic: the Nest module, the
 * types the libs that serve every app use, and the helpers of translated
 * labels. The tables are in the schema packages (database-auth,
 * database-core, database-sales…).
 */
export * from './database.module.js';
export * from './database.js';
export * from './localized.js';
export * from './merge-relations.js';
