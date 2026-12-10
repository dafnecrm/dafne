# @dafne/backend-assistant-sales

The AI assistant's sales tools (area `sales`): `SalesAssistantToolkit`
reads and proposes quotations, sales orders and invoices, with the sales
services. `AssistantSalesModule` adds it to the assistant
(`AssistantToolsModule.forFeature`); sales-api imports it. The assistant
itself, and core's toolkit, are in `@dafne/backend-assistant`. See
`docs/sales-assistant.md` (and `docs/assistant.md` for the assistant).

```sh
pnpm nx test @dafne/backend-assistant-sales
EVAL_MODEL=qwen3:8b pnpm nx eval @dafne/backend-assistant-sales   # a real model, not in CI
```
