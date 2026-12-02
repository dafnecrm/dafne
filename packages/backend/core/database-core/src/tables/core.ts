import { pgSchema } from 'drizzle-orm/pg-core';

/**
 * The core schema: the data every scenario shares (customers, products,
 * units, countries…), written only by its feature libs ("core"."customer").
 * Fixed name, the same in every environment (CLAUDE.md).
 */
export const coreSchema = pgSchema('core');
