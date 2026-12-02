import { defineRelations } from 'drizzle-orm';
import { mergeRelations, type DatabaseOf, type TransactionOf } from '@dafne/backend-database';
import { userGroupRelations } from '@dafne/backend-database-auth';
// auth.ts re-exports the users' and groups' tables of the auth schema (@dafne/backend-database-auth),
// outside tables/: drizzle-kit would put it in this package's migrations.
import * as auth from './auth.js';
import * as customers from './tables/customers.js';
import * as activities from './tables/activities.js';
import * as countries from './tables/countries.js';
import * as products from './tables/products.js';
import * as salesOrderTypes from './tables/sales-order-types.js';
import * as assistantProviders from './tables/assistant-providers.js';
import * as assistantModels from './tables/assistant-models.js';
import * as assistantAgents from './tables/assistant-agents.js';
import * as assistantConversations from './tables/assistant-conversations.js';
import * as uoms from './tables/uoms.js';
import * as uomConversions from './tables/uom-conversions.js';
import * as documentTemplates from './tables/document-templates.js';
import * as paymentTerms from './tables/payment-terms.js';

const { customerRelations, ...customerTables } = customers;
const { activityRelations, ...activityTables } = activities;
const { countryRelations, ...countryTables } = countries;
const { productRelations, ...productTables } = products;
const { salesOrderTypeRelations, ...salesOrderTypeTables } = salesOrderTypes;
const { assistantProviderRelations, ...assistantProviderTables } = assistantProviders;
const { assistantModelRelations, ...assistantModelTables } = assistantModels;
const { assistantAgentRelations, ...assistantAgentTables } = assistantAgents;
const { uomRelations, ...uomTables } = uoms;
const { uomConversionRelations, ...uomConversionTables } = uomConversions;
const { documentTemplateRelations, ...documentTemplateTables } = documentTemplates;
const { paymentTermRelations, ...paymentTermTables } = paymentTerms;

/** The core tables, and the auth ones they point to. */
export const schema = {
  ...auth,
  ...customerTables,
  ...activityTables,
  ...countryTables,
  ...productTables,
  ...salesOrderTypeTables,
  ...assistantProviderTables,
  ...assistantModelTables,
  ...assistantAgentTables,
  ...assistantConversations,
  ...uomTables,
  ...uomConversionTables,
  ...documentTemplateTables,
  ...paymentTermTables,
};

/** The relation parts of the core tables: a scenario's schema package merges them with its own. */
export const coreRelationParts = [
  customerRelations,
  activityRelations,
  countryRelations,
  productRelations,
  salesOrderTypeRelations,
  assistantProviderRelations,
  assistantModelRelations,
  assistantAgentRelations,
  userGroupRelations,
  uomRelations,
  uomConversionRelations,
  documentTemplateRelations,
  paymentTermRelations,
] as const;

// Tables plus the relations defined next to them.
export const relations = mergeRelations(defineRelations(schema), ...coreRelationParts);

/** The database as the core libs see it: the core and auth tables. */
export type Database = DatabaseOf<typeof relations>;
/** A transaction of Database (a CRUD write's, a state transition's). */
export type Transaction = TransactionOf<typeof relations>;
/** What a service reads with: the database, or a transaction. */
export type Executor = Database | Transaction;
