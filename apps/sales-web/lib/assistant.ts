import { defineAssistantAgentsTable } from "@dafne/frontend-assistant/assistant-agents";
import { defineAssistantModelsTable } from "@dafne/frontend-assistant/assistant-models";
import { defineAssistantProvidersTable } from "@dafne/frontend-assistant/assistant-providers";

/*
 * This app's configuration of @dafne/frontend-assistant: its tables (path,
 * links) and the fields it hides, one of each per resource, added by
 * `dafne g frontend-resource`. A hidden field, e.g.
 * `hiddenFields<CustomerDetail>(["assignedToId"])`, is left out of the
 * table, the detail and the form (<HiddenFields>).
 */

/** This app's assistant agents table (@dafne/frontend-assistant/assistant-agents), on /admin/assistant-agents. */
export const assistantAgentsTable = defineAssistantAgentsTable({
  path: "/admin/assistant-agents",
});

/** This app's assistant models table (@dafne/frontend-assistant/assistant-models), on /admin/assistant-models. */
export const assistantModelsTable = defineAssistantModelsTable({
  path: "/admin/assistant-models",
});

/** This app's assistant providers table (@dafne/frontend-assistant/assistant-providers), on /admin/assistant-providers. */
export const assistantProvidersTable = defineAssistantProvidersTable({
  path: "/admin/assistant-providers",
});
