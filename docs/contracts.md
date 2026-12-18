# API contracts

`@dafne/contracts` (`packages/contracts`) is the API's contract, shared by
the backends and the frontends: request schemas (Zod), response types and
the texts of their messages. Both sides import the same schema, so they
can't drift: the backend validates a body with it, the frontend's form
validates with it too, and both read the same response type.

```
packages/contracts/src/
├── index.ts          every area re-exported: import from '@dafne/contracts'
├── common.ts         helpers: requiredText, optionalText, requiredId, pageQuery, Page<T>, Json<T>, LANGUAGES…
├── messages/         the texts of the message keys: en.ts, it.ts, msg(), translateMessage()
├── auth/             users, roles, permissions (the catalog), user-groups, two-factor…
├── core/             customers, products, uoms, activities, assistant…
├── sales/            sales-orders, quotations, invoices…
├── platform/, tasks/, notifications/
└── <area>/index.ts   each area's files re-exported
```

The contracts are grouped by **area**, the areas of the backend and
frontend libs (`tools/boundaries.mjs`): a resource's contract
(`<area>/<plural>.ts`, and its spec) sits in the area of its backend lib.
The imports don't change: everything is exported from `@dafne/contracts`.
A contract imports the root helpers as `../common.ts` and
`../messages/index.ts`, another area's contracts as `../<area>/<file>.ts`.

## Rules

- **Plain Zod and TypeScript only**: no Nest, no Node, no database, since
  the frontend imports it too. Its scope tag is `scope:shared`: it depends
  on no other workspace package ([Project boundaries](boundaries.md)).
- **TypeScript sources, no build**: Next compiles them
  (`transpilePackages`), the backends bundle them (rspack). Relative
  imports end in `.ts` (Turbopack doesn't map `.js` to `.ts`).
- **A new contract comes from the CLI**: `dafne g contract <name>`
  (`--area`, default its backend's area), or with a whole resource `dafne
  g backend-resource <name>` (in the resource's area), exported from its
  area's `index.ts`; `dafne sync
  contract <resource>` keeps it in line with its table
  ([The `dafne` CLI](cli.md#sync-contract)).
- **A change needs both owners**: `.github/CODEOWNERS` asks the backend
  and the frontend reviewers.

## A resource's contract

Each file (`core/customers.ts`, `sales/sales-orders.ts`…) has two parts.

**Requests**: Zod schemas, and the types of their input and output:

| Export | What |
| ------ | ---- |
| `<singular>BodySchema` | Body of `POST /<plural>` and `PUT /<plural>/:id` (`z.strictObject`: unknown fields fail). `PUT` replaces the whole record: omitted optional fields are cleared |
| `<Singular>BodyInput` | `z.input`: what a client sends (blank optional fields may be `""`, null or missing) |
| `<Singular>Body` | `z.output`: what the backend gets after validation (blanks are null) |
| `<S>_SORT_FIELDS`, `<S>_FILTER_FIELDS` | The fields the list can be sorted and filtered by |
| `list<Plural>QuerySchema`, `List<Plural>Query` | The list's query string: `limit`, `offset`, one param per filter, `sortBy`, `sortDirection` |
| `<S>_STATUSES`, `<singular>StatusBodySchema` | A resource with a [state machine](fsm.md): its statuses, the body of `POST /:id/status` |

**Responses**: plain TypeScript types, with dates as `Date`:

| Export | What |
| ------ | ---- |
| `Listed<Singular>` | A record in the list |
| `<Plural>List` | `Page<Listed<Singular>>`: `{ items, total, limit, offset }`, the response of `GET /<plural>` |
| `<Singular>Detail` | The response of `GET /:id`, `POST` and `PUT` (with `createdBy`, `updatedBy`…) |

The services and controllers are typed by them
([CRUD resources](crud.md)), and the
CLI's templates and syncs rely on these names.

## Helpers (`common.ts`)

| Helper | What |
| ------ | ---- |
| `requiredText(max, error)` | Trimmed text; blank fails with `error` |
| `optionalText(inner)` | Trimmed; blank, null or missing become null, so a form can send `""` |
| `requiredNumber`, `requiredInt` | Numbers (a blank number input fails) |
| `optionalDate(error)` | Blank, null or missing become null; anything else a valid date |
| `requiredId(error)`, `optionalId(error)` | A key to another record: a positive integer, as a number or the text a form sends |
| `translationsSchema(fields)`, `translated()` | A record's labels in the other languages ([Translated labels](databases.md#translated-labels)) |
| `pageQuery`, `SORT_DIRECTIONS` | `limit` (1–100) and `offset`; `asc`, `desc` |
| `Page<T>` | A page of a list |
| `Json<T>` | A response type as the client gets it: JSON has no dates, so every `Date` is an ISO string |
| `LANGUAGES`, `DEFAULT_LANGUAGE` | The languages (`en`, `it`) and the default one (`en`) |

## Messages

Schemas hold **message keys**, not texts: `msg('customers.name.required')`
(checked at compile time against the English catalog). The services throw
them too (`new NotFoundException(msg('customers.notFound'))`). Keys follow
`<resource>.<field>.<rule>`.

- **The texts** are in `messages/en.ts` and `messages/it.ts`
  (`CONTRACT_MESSAGES`): every new key goes in both.
  `translateMessage(key, locale)` gives a key's text, or null.
- **The backend** validates with `ZodValidationPipe`
  (`@dafne/backend-common`), which answers 400 with one `"path: key"` per
  issue. `I18nExceptionFilter` translates every error's keys into the
  request's language (`Accept-Language`, default `en`), and keeps a single
  key as `messageKey`, so a client can tell what the error is about.
- **The frontend** merges the catalog into its messages under `contracts`
  (`apps/sales/web/i18n/request.ts`), and its forms validate with the
  same schemas (`formSchema<Values>()(customerBodySchema)`,
  `@dafne/frontend-forms`), so a field shows the same text either side
  finds it wrong.

## Calling the API

The frontend calls the APIs from its server, with `backendFetch` (the
app's API) and `authFetch` (`apps/auth/api`) from `@dafne/frontend-api/server`.
They forward the browser's cookies, the user's language
(`Accept-Language`) and `Origin: APP_URL` (Better Auth's CSRF check). A
response is typed as `Json<<Singular>Detail>`; an error is a
`BackendError` with its status and body.

## See also

- [Architecture](architecture.md)
- [Column tags](column-tags.md): where a column goes in the contract
- [The `dafne` CLI](cli.md)
