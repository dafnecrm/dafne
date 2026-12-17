[← Index](README.md)

# Core data

The **core** area holds the data every app shares: customers and their
addresses, payment terms, products, units of measure and their
conversions, countries and activities. An app's own records (a sales
quotation, an order…) point to it; it never points back to them.

Price conditions, document templates and the assistant are in core too,
and have their own pages: [Pricing](pricing.md), [Documents](documents.md),
[Assistant](assistant.md).

## The rules

- **One schema, `core`**: its tables are declared with `coreSchema.table`
  in `@dafne/backend-database-core`, which also holds their migrations
  (never an app). An app's schema package merges core's relations
  (`coreRelationParts`) and re-exports it, so an app's queries reach core
  tables too ([Databases](databases.md)).
- **Written only by its feature lib**: customers only through
  `@dafne/backend-customers`, products only through
  `@dafne/backend-products`, and so on. An app reads core tables, and
  references them with foreign keys, but adds behaviour to their writes
  through hooks (`CrudHooksModule.forFeature`, [CRUD](crud.md)), not by
  writing to them.
- **Dependencies go one way**: app → core → auth. Core libs never import
  an app's (`area:core` never depends on `area:sales`,
  [Boundaries](boundaries.md)).
- **A table moves to core** when a second app must read it or reference
  it (`ALTER TABLE … SET SCHEMA core`); a new one starts there with
  `dafne g backend-resource <name> --area core`.

## What's in it

| Data | Backend lib | Tables (`core.`) | Routes | Frontend lib | Pages |
| ---- | ----------- | ---------------- | ------ | ------------ | ----- |
| Customers | `@dafne/backend-customers` | `customer`, `customer_address` | `/customers` | `@dafne/frontend-customers` | `/customers` |
| Payment terms | `@dafne/backend-customers` | `payment_term`, `payment_term_translation` | `/payment-terms` | `@dafne/frontend-payment-terms` | `/payment-terms` |
| Products | `@dafne/backend-products` | `product`, `product_uom`, `product_translation` | `/products` | `@dafne/frontend-products` | `/products` |
| Units of measure | `@dafne/backend-uom` | `uom`, `uom_translation` | `/uoms` | `@dafne/frontend-products` | `/uoms` |
| Unit conversions | `@dafne/backend-uom` | `uom_conversion` | `/uom-conversions` | `@dafne/frontend-products` | `/uom-conversions` |
| Countries, places | `@dafne/backend-geo` | `country` | `/geo/countries`, `/geo/search` | `@dafne/frontend-geo` | (fields of other forms) |
| Activities | `@dafne/backend-activities` | `activity` | `/activities` | `@dafne/frontend-activities` | `/activities` |

Every resource is a [CRUD resource](crud.md) (`list | get | create |
update | delete`, lists as `Page<T>`), with its contract in
`@dafne/contracts` ([Contracts](contracts.md)). Deletion is logical
(`deletedAt`): a deleted record is hidden from every query, but kept.
Every record keeps who created and last updated it (`createdById`,
`updatedById`, set to null when the user is removed).

## Customers

A customer is a **person** or a **company**: a person has a fiscal code
and a birth date, a company a VAT number. Besides its name it has:

- an **email**, unique among all customers, deleted ones included;
- a **language**, the one its documents are written in (blank: the
  user's);
- a **payment term** (`paymentTermId`), the default of its documents;
- a **sales rep** (`assignedToId`), the user who follows it: it decides
  what a sales rep sees ([Data scope](#data-scope));
- its **addresses**, at most one per type: `residence`, `domicile`,
  `head_office`, `shipping`, `billing`. The address fields are filled
  from a place search ([Countries and places](#countries-and-places)).

Its writes need the `Customer` permissions (`@Can`,
[Permissions](auth-permissions.md)), and its changes are logged
(`GET /customers/:id/changes`, [Change log](changelog.md)).

## Payment terms

A payment term says when a document is paid: an `id` (up to 5
characters), a description (translated), the number of `days` and
whether it is `active`. Its changes are logged too
(`GET /payment-terms/:id/changes`).

## Products, units and conversions

A **product** has a name and a description (translated), a `price` and a
**base unit** (`uomId`): the price is per base unit. It can also be sold
in other **units** (`units`): each needs a conversion to the base unit,
and `GET /products/:id/uoms` lists the units a product can be sold in.
Its writes need the `Product` permissions, its changes are logged.

A **unit of measure** is identified by its symbol (`id`, up to 10
characters: `kg`, `pz`…), with a name and a description (translated) and
a kind: `weight`, `volume`, `length`, `area`, `count` or `time`.

A **conversion** turns one unit into another: `fromUomId`, `toUomId`
(never the same) and a `factor` (1 `fromUomId` = `factor` `toUomId`).
`GET /uom-conversions?uomId=…` finds those of a unit on either side.

The conversions are what [pricing](pricing.md) uses to get an item's
list price: its quantity, in the unit it is sold in, turned into the
product's base unit, times the product's price.

Core libs don't know an app's records: an app that must keep a product
from being deleted while used adds a pre hook on `products` (e.g. the
sales app's `ProductNotUsedHook`, blocking the deletion of a product in a
quotation, an order or an invoice).

## Countries and places

`core.country` holds the countries (an ISO code, `id`, and a name);
`GET /geo/countries` lists them (cached, as they rarely change).

`GET /geo/search?q=…&limit=…` finds addresses, streets, cities,
provinces, regions and countries with [Photon](https://github.com/komoot/photon),
a geocoder on OpenStreetMap data: Komoot's public instance by default,
another one with `PHOTON_URL`. The forms use it to fill an address.

## Activities

An activity is something to do about a customer: a `call`, an `email`, a
`meeting` or a `task`, with a due date and the user it is **assigned
to**. A pre hook checks the assignment: the assignee must be a backoffice
user or a sales rep, and a sales rep only on the customers they follow.

Its status is a [state machine](fsm.md): `open` ↔ `closed`
(`POST /activities/:id/status`, `GET /activities/:id/next-statuses`),
with the `Activity.changeStatus` permission, and its changes (status
included) are logged.

Its tasks module (`@dafne/backend-activities/tasks`) adds the
`activities.reminder` task ([Tasks](tasks.md)): every day at 18:02, one
email to the assignee of each open activity due in two days, through the
emails' queue ([Notifications](notifications.md)).

## Data scope

Customers and activities follow the [data scope](auth-data-scope.md):
a user with an own-data role (a sales rep) sees and changes only the
customers they created or follow (`assignedToId`) and the activities they
created or are assigned to (`scope.ts` in `@dafne/backend-database-core`). Products,
units, conversions, payment terms and countries are the same for
everyone.

## Translated labels

Products, units and payment terms keep their labels in the default
language (`en`) in their own columns, the others in a
`<record>_translation` table. Their services read them in the request's
language (`currentLocale()`, [Databases](databases.md)).
