[← Index](README.md)

# Sales assistant

The sales app runs the [AI assistant](assistant.md) in `apps/sales-api`,
with core's tools and its own (quotations, orders), and shows it in
`apps/sales-web`.

```
sales-web panel ─SSE─> route handler (/api/assistant/:id/messages) ─cookie─> sales-api /assistant
                                                                               │
                                       ChatService ── ModelFactory(provider, model) ── streamText(tools)
                                                                               │
                                     CustomersService · SalesOrdersService · ActivitiesService · ProductsService
```

## Pieces

| Piece | What |
| ----- | ---- |
| `apps/sales-api` | Imports `AssistantModule`, `AssistantSalesModule` and the providers', models' and agents' modules; holds the providers' keys (`ANTHROPIC_API_KEY`…) and `ASSISTANT_RATE_LIMIT` |
| `@dafne/backend-assistant-sales` (area `sales`) | `SalesAssistantToolkit`, added by `AssistantSalesModule` (`AssistantToolsModule.forFeature`), and the model eval |
| `apps/sales-web` | The panel (`components/assistant-button.tsx`, ⌘J), the route handler (`app/[locale]/api/assistant/[conversationId]/messages/route.ts`), the super-admins' pages (`/admin/assistant-*`, under `app/[locale]/(app)/(admin)/admin/(super-admin)`) |

The first core migration (`@dafne/backend-database-core`) seeds an
Anthropic provider, a local Ollama ("Ollama (locale)") with `qwen3:8b`,
and the "Assistente vendite" agent, all disabled.

## The sales tools

`SalesAssistantToolkit` calls the sales services, as their controllers do:

| Reads | Writes |
| ----- | ------ |
| `list_sales_orders`, `get_sales_order`, `list_quotations`, `get_quotation` | `propose_change_sales_order_status`, `propose_create_sales_order`, `propose_create_quotation` |

- `propose_create_sales_order` finds the customer and the products by name
  (asking back when several match) and picks the only active order type,
  so small models need no ids.
- A sales tool goes in `SalesAssistantToolkit` (inject the service, add
  its module to `AssistantSalesModule`'s `imports`), then as in
  [Adding a tool](assistant.md#adding-a-tool).

## Comparing models

`eval/assistant.eval.ts` (`@dafne/backend-assistant-sales`, the core and
sales toolkits) asks fixed CRM requests (counting a customer's open
orders, proposing a customer, an ambiguous name…) to a real model, over a
CRM faked in memory, and checks the tools it called. Not in CI.

```sh
EVAL_MODEL=qwen3:8b EVAL_REASONING=none pnpm nx eval @dafne/backend-assistant-sales
EVAL_KIND=anthropic EVAL_MODEL=claude-opus-5-5 EVAL_REASONING=low pnpm nx eval @dafne/backend-assistant-sales
```
