// The core tables (@dafne/backend-database-core) the sales tables point to
// (an order's customer, its items' products and units…) and join: every
// query names their schema ("core"."customer"). Not in tables/:
// drizzle-kit writes every table its schema files export into this
// package's migrations.
export {
  customer,
  product,
  salesOrderType,
  uom,
  paymentTerm,
} from '@dafne/backend-database-core';
