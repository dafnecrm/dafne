import type { Tool } from 'ai';
import { z } from 'zod';
import { translate } from '@dafne/backend-common';
import type { Actor } from '@dafne/backend-crud';
import type {
  ASSISTANT_READ_TOOLS,
  ASSISTANT_WRITE_TOOLS,
  AssistantAction,
  AssistantToolName,
  ContractLocale,
  PermissionAction,
  PermissionSubject,
} from '@dafne/contracts';
import type { AppAbility } from '@dafne/permissions';

export type ReadToolName = (typeof ASSISTANT_READ_TOOLS)[number];
export type WriteToolName = (typeof ASSISTANT_WRITE_TOOLS)[number];

/*
 * The assistant's tools come from toolkits: each lib that has something for
 * the assistant (core's customers, activities and products; sales' orders
 * and quotations…) writes one, an injectable with its own services, and adds
 * it with `AssistantToolsModule.forFeature(MyToolkit, { imports })`. An app
 * gets the tools of the toolkits it imports; an agent's tools that no
 * toolkit of the app has are left out. The names are the contract's
 * (ASSISTANT_READ_TOOLS, ASSISTANT_WRITE_TOOLS), for the agents' settings.
 *
 * Read tools run as soon as the model calls them. Write tools only
 * *propose*: the tool validates the change with the contract's own schema
 * and saves it as a pending action; nothing is written until the user
 * confirms it in the UI, and then it runs as that user (CrudHooks, change
 * log and state machine guards included).
 *
 * The services are called directly, as the controllers do: a tool must
 * never reach what a controller keeps from the app's users (e.g.
 * `@Roles(...)` routes), since every user who can chat can call it.
 */

/** What a confirmed action gave back: the record it wrote. */
export interface ActionResult {
  resource: string;
  id: number;
}

export interface WriteTool<Input> {
  /** What the user must be allowed (their groups' permissions) to propose and run it. */
  needs: { action: PermissionAction; subject: PermissionSubject };
  description: string;
  inputSchema: z.ZodType<Input>;
  /** Validates and builds the payload; a string is an error for the model. */
  prepare: (input: Input, locale: ContractLocale) => Promise<Record<string, unknown> | string>;
  /** Runs a confirmed payload as `actor`. */
  run: (payload: Record<string, unknown>, actor: Actor) => Promise<ActionResult>;
}

/** A write tool with its input type erased, to keep them in one map. */
export const erase = <Input>(definition: WriteTool<Input>) => definition as unknown as WriteTool<unknown>;

/** A lib's tools for the assistant. */
export interface AssistantToolkit {
  /** Its read tools (ai's `tool()`), by name. */
  readTools(): Partial<Record<ReadToolName, Tool>>;
  /** Its write tools, by name. */
  writeTools(): Partial<Record<WriteToolName, WriteTool<unknown>>>;
}

/** The conversation a toolset works for. */
export interface ToolContext {
  conversationId: number;
  locale: ContractLocale;
  /** What the user may do: write tools they aren't allowed are left out. */
  ability: AppAbility;
  /** Saves a proposed write as a pending action, for the user to confirm. */
  propose: (kind: AssistantToolName, toolCallId: string, payload: Record<string, unknown>) => Promise<AssistantAction>;
}

/*
 * Helpers for the toolkits. Read tools' outputs are compact (only the fields
 * an answer needs, at most MAX_ROWS rows) so small local models keep their
 * context.
 */

export const MAX_ROWS = 20;
export const limit = z.int().min(1).max(MAX_ROWS).optional().describe(`Max rows (default 10, at most ${MAX_ROWS})`);
export const id = z.int().positive();

/** Long free text cut, so one record can't fill the context. */
export const clip = (text: string | null, max = 500) =>
  text && text.length > max ? `${text.slice(0, max)}…` : text;

export const day = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

/** Zod issues as "path: message", in the user's language. */
export function issues(error: z.ZodError, locale: ContractLocale): string {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'input'}: ${translate(issue.message, locale)}`)
    .join('; ');
}

/**
 * One record from what the user called it: an id, the only match, or the
 * match by exact name. Otherwise a question for the model to ask.
 */
export async function resolve<T extends { id: number; name: string }>(
  what: string,
  value: string,
  find: (search: string) => Promise<T[]>,
): Promise<T | string> {
  const found = await find(value.trim());
  const exact = found.filter((item) => item.name.toLowerCase() === value.trim().toLowerCase() || String(item.id) === value.trim());
  if (exact.length === 1) {
    return exact[0]!;
  }
  if (found.length === 1) {
    return found[0]!;
  }
  return found.length
    ? `Several ${what}s match "${value}": ${found.map((item) => `${item.name} (id ${item.id})`).join(', ')}. Ask the user which one.`
    : `No ${what} matches "${value}". Tell the user.`;
}
