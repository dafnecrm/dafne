import { HttpException, Injectable } from '@nestjs/common';
import { tool, type Tool, type ToolSet } from 'ai';
import type { z } from 'zod';
import { translate } from '@dafne/backend-common';
import type { AssistantAction, AssistantToolName, ContractLocale } from '@dafne/contracts';
import { AssistantToolsRegistry } from './assistant-tools.module.js';
import type { ToolContext, WriteTool, WriteToolName } from './toolkit.js';

/**
 * Builds the toolset of a conversation: the agent's tools only, from the
 * app's toolkits (AssistantToolsModule.forFeature), bound to the
 * conversation (for proposed writes).
 */
@Injectable()
export class AssistantTools {
  constructor(private readonly registry: AssistantToolsRegistry) {}

  build(names: readonly AssistantToolName[], context: ToolContext): ToolSet {
    const writes = this.registry.writeTools();
    const all: Partial<Record<AssistantToolName, Tool>> = {
      ...this.registry.readTools(),
      ...proposals(writes, context),
    };
    const tools: ToolSet = {};
    for (const name of names) {
      const write = writes[name as WriteToolName];
      // The model can't propose what the user may not do.
      if (write && !context.ability.can(write.needs.action, write.needs.subject)) {
        continue;
      }
      // Tools since removed, or of a toolkit this app hasn't, are skipped.
      const definition = all[name];
      if (definition) {
        tools[name] = withReadableErrors(definition, context.locale);
      }
    }
    return tools;
  }

  /** The write tool of a pending action's kind, to run it once confirmed. */
  writeTool(kind: string): WriteTool<unknown> | undefined {
    return this.registry.writeTools()[kind as WriteToolName];
  }
}

/** What the model reads after proposing. */
const proposed = (action: AssistantAction) => ({
  proposed: true,
  actionId: action.id,
  note: 'Saved as a proposal: the user must confirm it in the app. Tell them briefly what you proposed; do not propose it again.',
});

/** The write tools as the model calls them: they save a proposal, never write. */
function proposals(
  writes: Partial<Record<WriteToolName, WriteTool<unknown>>>,
  context: ToolContext,
): Partial<Record<WriteToolName, Tool>> {
  const tools: Partial<Record<WriteToolName, Tool>> = {};
  for (const [name, definition] of Object.entries(writes) as [WriteToolName, WriteTool<unknown>][]) {
    tools[name] = tool({
      description: definition.description,
      inputSchema: definition.inputSchema as z.ZodType<Record<string, unknown>>,
      execute: async (input, { toolCallId }) => {
        const payload = await definition.prepare(input, context.locale);
        if (typeof payload === 'string') {
          return { proposed: false, error: payload };
        }
        return proposed(await context.propose(name, toolCallId, payload));
      },
    });
  }
  return tools;
}

/**
 * The CRM's errors (404, 400, 409…) go back to the model as a result it can
 * read and act on (e.g. "Customer not found"), in the user's language;
 * anything else is a real failure and stops the answer.
 */
function withReadableErrors(definition: Tool, locale: ContractLocale): Tool {
  const execute = definition.execute;
  if (!execute) {
    return definition;
  }
  return {
    ...definition,
    execute: async (input: unknown, options: Parameters<typeof execute>[1]) => {
      try {
        return await execute(input, options);
      } catch (error) {
        if (error instanceof HttpException) {
          return { error: errorText(error, locale) };
        }
        throw error;
      }
    },
  } as Tool;
}

export function errorText(error: HttpException, locale: ContractLocale): string {
  const response = error.getResponse();
  const message =
    typeof response === 'object' && response !== null && 'message' in response
      ? (response as { message: unknown }).message
      : error.message;
  const messages = Array.isArray(message) ? message : [message];
  return messages.map((m) => translate(String(m), locale)).join('; ');
}
