[← Index](README.md)

# The AI assistant

An app's users can ask in plain language, e.g. "how many open orders does
Rossi Srl have?" or "create the customer Rossi Srl". A side panel
(`@dafne/frontend-assistant`, ⌘J) talks to the app's API
(`@dafne/backend-assistant`, `/assistant/*`), which runs the model and its
tools.

```
app's frontend panel ─SSE─> route handler (/api/assistant/:id/messages) ─cookie─> app's API /assistant
                                                                                    │
                                          ChatService ── ModelFactory(provider, model) ── streamText(tools)
                                                                                    │
                                                    toolkits ── the areas' services (core, the app's)
```

This page describes the assistant every app shares. Each app adds the
tools of its own area: see its page ([Sales assistant](sales-assistant.md)).

## Providers, models, agents

The loop runs in the app's API with the [AI SDK](https://ai-sdk.dev) (`ai`),
so the provider is a setting, not code:

| Kind (`assistant_provider.kind`) | Adapter                      | For                                   |
| -------------------------------- | ---------------------------- | ------------------------------------- |
| `anthropic`                      | `@ai-sdk/anthropic`          | Claude                                |
| `openai`                         | `@ai-sdk/openai`             | OpenAI                                |
| `openai-compatible`              | `@ai-sdk/openai-compatible`  | Ollama, LM Studio, vLLM (`baseUrl`)   |

- A **provider** names the env var of the API holding its key
  (`apiKeyEnv`, e.g. `ANTHROPIC_API_KEY`): keys never go in the database.
  "Test connection" (`POST /assistant-providers/:id/check`) lists its models.
- A **model** is a provider's model id plus options: `reasoning`
  (`none`…`max`, mapped by the AI SDK for each provider) and `temperature`.
  Only enabled models with `supportsTools` are offered.
- An **agent** is what users pick: instructions (added to the fixed rules
  in `chat/system-prompt.ts`), its tools, a default model, and whether
  users may switch model.

All three are CRUD resources (`AssistantProvidersModule`,
`AssistantModelsModule`, `AssistantAgentsModule`) managed by
**super-admins** only (`@SuperAdmin()`).

## Who can use an agent

An agent's **audience** is `everyone` (every user of the app) or
`groups`: only the members of the [user groups](auth-user-groups.md)
it lists (`assistant_agent_group`). Super-admins can use every agent anyway,
to set them up and try them; admins follow the audience like everyone else.

One rule, `canUse()` in `chat/conversations.service.ts`, decides it
everywhere: the agents a user is offered (`GET /assistant/agents`),
starting a conversation, sending a message, switching model, confirming
an action. A user taken out of a group keeps their old conversations
(readable, deletable), but gets 403 `assistant.agent.unavailable` when
writing to them.

## Tools and confirmations

The tools come from **toolkits**: each area that has something for the
assistant writes one (`AssistantToolkit`, `@dafne/backend-assistant`'s
`src/tools/toolkit.ts`), an injectable with its read and write tools, and
adds it with `AssistantToolsModule.forFeature(Toolkit, { imports })`. Core's
(`CoreAssistantToolkit`) comes with `AssistantModule`:

| Reads | Writes |
| ----- | ------ |
| `search_customers`, `get_customer`, `list_activities`, `get_activity`, `list_products`, `get_product` | `propose_create_customer`, `propose_update_customer`, `propose_create_activity`, `propose_close_activity` |

An app gets the tools of the toolkits it imports: an agent's tool no
toolkit has is left out. The tools call the services directly, the way
the controllers do:

- **Reads** run at once and answer compact JSON, at most 20 rows, with
  `total` for counts.
- **Writes** (`propose_*`) never write: they validate with the contract's
  schema and save a pending `assistant_action`. The panel shows it as a
  card; **Confirm** (`POST /assistant/actions/:id/confirm`) runs it as the
  user, through the service, so hooks, change log and state machine guards
  apply. Either way the model gets an app note with the outcome.
- Tools for small models take what the user said, not ids, when they can:
  find records by name, and ask back when several match.
- If a turn ends with no text (small models sometimes stop after their
  tools), the model gets one more call, tools off, to answer in words; if it
  still says nothing the user sees `assistant.noAnswer`.
- A tool must never reach what a controller keeps from the app's users
  (`@Roles(...)`): everyone who can chat can call every tool of their
  agent. That's why there's no users tool.

## Conversations

`assistant_conversation`, `assistant_message` and `assistant_action` (core
schema) belong to one user. Messages are stored append-only in the AI
SDK's provider-neutral format (`ModelMessage`), so a conversation can move
to another model. A user may send `ASSISTANT_RATE_LIMIT` messages (default
30) every 10 minutes; each answer has at most 8 model calls.

## Local models (Ollama)

```sh
ollama pull qwen3:8b
OLLAMA_CONTEXT_LENGTH=16384 ollama serve
```

Then enable an `openai-compatible` provider pointing at Ollama, and its
model. Notes:

- Ollama's OpenAI-compatible API ignores `num_ctx`: set the context with
  `OLLAMA_CONTEXT_LENGTH` (or a Modelfile).
- Use models with tool calling (qwen3, llama3.1+, gemma4…), and try
  reasoning `none`: far faster on a laptop.
- About 12 GB of free memory: `qwen3:8b`; less: `qwen3:4b`.

## Adding a tool

1. Add its name to `ASSISTANT_READ_TOOLS` or `ASSISTANT_WRITE_TOOLS`
   (`packages/contracts/src/core/assistant.ts`).
2. Write it in the toolkit of its area: `readTools()`, or, for a write,
   `prepare` and `run` in `writeTools()` (inject the service in the
   toolkit, and its module in the `imports` of
   `AssistantToolsModule.forFeature`). A new area writes a toolkit of its
   own, in a lib of its area, which the app imports.
3. Add its labels to the frontend's messages (`assistantAgents.tools`,
   `assistantChat.tools`, and for writes `assistantChat.action.title`).
4. Turn it on in the agents that should have it.

## See also

- [Sales assistant](sales-assistant.md)
- [Architecture](architecture.md)
- [Databases and migrations](databases.md)
