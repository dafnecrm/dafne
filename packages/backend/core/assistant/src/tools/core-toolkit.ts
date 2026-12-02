import { Injectable } from '@nestjs/common';
import { tool, type Tool } from 'ai';
import { z } from 'zod';
import { ActivitiesService } from '@dafne/backend-activities';
import { CustomersService } from '@dafne/backend-customers';
import { ProductsService } from '@dafne/backend-products';
import {
  ACTIVITY_STATUSES,
  ACTIVITY_TYPES,
  activityBodySchema,
  CUSTOMER_ADDRESS_TYPES,
  CUSTOMER_TYPES,
  customerBodySchema,
  listActivitiesQuerySchema,
  listCustomersQuerySchema,
  listProductsQuerySchema,
  type CustomerAddressBody,
  type CustomerBodyInput,
  type CustomerDetail,
} from '@dafne/contracts';
import {
  clip,
  day,
  erase,
  id,
  issues,
  limit,
  type AssistantToolkit,
  type ReadToolName,
  type WriteTool,
  type WriteToolName,
} from './toolkit.js';

/** A customer as the body of its PUT (which replaces it whole). */
function customerBody(customer: CustomerDetail): CustomerBodyInput {
  return {
    type: customer.type,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    birthDate: day(customer.birthDate),
    fiscalCode: customer.fiscalCode,
    vatNumber: customer.vatNumber,
    notes: customer.notes,
    addresses: customer.addresses.map(({ id: _id, ...address }) => address),
  };
}

const customerFields = {
  name: z.string().max(255),
  email: z.string().max(255),
  phone: z.string().max(32).optional().describe('International format, e.g. +39 06 1234567'),
  vatNumber: z.string().max(13).optional().describe('Companies: Italian partita IVA'),
  fiscalCode: z.string().max(16).optional().describe('Persons: Italian codice fiscale'),
  birthDate: z.string().max(10).optional().describe('Persons: YYYY-MM-DD'),
  notes: z.string().max(4000).optional(),
};

const addressInput = z.object({
  type: z
    .enum(CUSTOMER_ADDRESS_TYPES)
    .describe('residence or domicile for persons, head_office for companies; shipping, billing for both'),
  street: z.string().max(255).describe('Street and house number'),
  city: z.string().max(100),
  postalCode: z.string().max(20).optional(),
  region: z.string().max(100).optional().describe('Province or region, e.g. MI'),
  countryCode: z.string().max(2).optional().describe('ISO 3166-1 alpha-2, e.g. FR; leave it out for Italy'),
});
type AddressInput = z.infer<typeof addressInput>;

/** An address from the model as the contract wants it: Italy unless said otherwise. */
const addressBody = (address: AddressInput): CustomerAddressBody => ({
  type: address.type,
  street: address.street,
  city: address.city,
  postalCode: address.postalCode ?? null,
  region: address.region ?? null,
  countryCode: address.countryCode ?? 'IT',
});

/**
 * The core tools: customers, activities and products (AssistantModule adds
 * them). The scenarios add theirs (e.g. @dafne/backend-assistant-sales).
 */
@Injectable()
export class CoreAssistantToolkit implements AssistantToolkit {
  constructor(
    private readonly customers: CustomersService,
    private readonly activities: ActivitiesService,
    private readonly products: ProductsService,
  ) {}

  readTools(): Partial<Record<ReadToolName, Tool>> {
    return {
    search_customers: tool({
      description:
        'Find customers by name or id (free text), optionally by type. Use it before any other tool that needs a customer id. Returns how many match (total) and the first rows.',
      inputSchema: z.object({
        query: z.string().max(255).optional().describe('Part of the name, or the id'),
        type: z.enum(CUSTOMER_TYPES).optional().describe('person or company'),
        limit,
      }),
      execute: async ({ query, type, limit: max }) => {
        const page = await this.customers.list(
          listCustomersQuerySchema.parse({ search: query, type, limit: max ?? 10, sortBy: 'name', sortDirection: 'asc' }),
        );
        const exact = page.items.some((c) => c.name.toLowerCase() === query?.trim().toLowerCase());
        return {
          total: page.total,
          items: page.items.map((c) => ({ id: c.id, type: c.type, name: c.name, email: c.email, phone: c.phone })),
          // Small models follow tool results better than the system prompt.
          ...(page.total > 1 && !exact
            ? { note: 'Several customers match and none by its exact name: ask the user which one, do not pick one.' }
            : {}),
        };
      },
    }),

    get_customer: tool({
      description: 'One customer with its details and addresses, by id.',
      inputSchema: z.object({ id }),
      execute: async ({ id: customerId }) => {
        const c = await this.customers.get(customerId);
        return {
          id: c.id,
          type: c.type,
          name: c.name,
          email: c.email,
          phone: c.phone,
          vatNumber: c.vatNumber,
          fiscalCode: c.fiscalCode,
          birthDate: day(c.birthDate),
          notes: clip(c.notes),
          addresses: c.addresses.map((a) => ({
            type: a.type,
            street: a.street,
            city: a.city,
            postalCode: a.postalCode,
            region: a.region,
            countryCode: a.countryCode,
          })),
        };
      },
    }),

    list_activities: tool({
      description: 'Activities (calls, emails, meetings, tasks), newest first, by name, type or status.',
      inputSchema: z.object({
        name: z.string().max(255).optional(),
        type: z.enum(ACTIVITY_TYPES).optional(),
        status: z.enum(ACTIVITY_STATUSES).optional(),
        limit,
      }),
      execute: async ({ name, type, status, limit: max }) => {
        const page = await this.activities.list(
          listActivitiesQuerySchema.parse({ name, type, status, limit: max ?? 10 }),
        );
        return {
          total: page.total,
          items: page.items.map((a) => ({
            id: a.id,
            name: a.name,
            type: a.type,
            status: a.status,
            dueDate: day(a.dueDate),
          })),
        };
      },
    }),

    get_activity: tool({
      description: 'One activity with its notes, by id.',
      inputSchema: z.object({ id }),
      execute: async ({ id: activityId }) => {
        const a = await this.activities.get(activityId);
        return {
          id: a.id,
          name: a.name,
          type: a.type,
          status: a.status,
          dueDate: day(a.dueDate),
          completedAt: day(a.completedAt),
          notes: clip(a.notes),
        };
      },
    }),

    list_products: tool({
      description: 'Products by name, with their price.',
      inputSchema: z.object({ name: z.string().max(255).optional(), limit }),
      execute: async ({ name, limit: max }) => {
        const page = await this.products.list(
          listProductsQuerySchema.parse({ name, limit: max ?? 10, sortBy: 'name', sortDirection: 'asc' }),
        );
        return {
          total: page.total,
          items: page.items.map((p) => ({ id: p.id, name: p.name, price: p.price })),
        };
      },
    }),

    get_product: tool({
      description: 'One product with its description, by id.',
      inputSchema: z.object({ id }),
      execute: async ({ id: productId }) => {
        const p = await this.products.get(productId);
        return { id: p.id, name: p.name, price: p.price, description: clip(p.description) };
      },
    }),
    };
  }

  writeTools(): Partial<Record<WriteToolName, WriteTool<unknown>>> {
    const createCustomerInput = z.object({
      type: z.enum(CUSTOMER_TYPES),
      ...customerFields,
      addresses: z.array(addressInput).max(20).optional().describe('Only those the user gave; at most one of each type'),
    });
    const createCustomer: WriteTool<z.infer<typeof createCustomerInput>> = {
      needs: { action: 'create', subject: 'Customer' },
      description:
        'Propose creating a customer, with its addresses if the user gave them. The user confirms it in the UI: never say it is created. Ask for the email if the user did not give it.',
      inputSchema: createCustomerInput,
      prepare: async (input, locale) => {
        const body = { ...input, addresses: (input.addresses ?? []).map(addressBody) };
        const parsed = customerBodySchema.safeParse(body);
        return parsed.success ? { body } : issues(parsed.error, locale);
      },
      run: async (payload, actor) => {
        const created = await this.customers.create(customerBodySchema.parse(payload.body), actor);
        return { resource: 'customers', id: created.id };
      },
    };

    const updateCustomerInput = z.object({
      id: z.int().positive(),
      changes: z
        .object({
          name: customerFields.name.optional(),
          email: customerFields.email.optional(),
          phone: customerFields.phone,
          vatNumber: customerFields.vatNumber,
          fiscalCode: customerFields.fiscalCode,
          birthDate: customerFields.birthDate,
          notes: customerFields.notes,
          addresses: z
            .array(addressInput)
            .max(20)
            .optional()
            .describe('Addresses to add, or to replace those of the same type; the others stay'),
        })
        .describe('Only the fields to change'),
    });

    /** `current` with `changes` on top: same type replaced in place, new types appended. */
    function mergeAddresses(current: CustomerAddressBody[], changes: CustomerAddressBody[]): CustomerAddressBody[] {
      const merged = current.map((address) => changes.find((change) => change.type === address.type) ?? address);
      return [...merged, ...changes.filter((change) => !current.some((address) => address.type === change.type))];
    }

    const updateCustomer: WriteTool<z.infer<typeof updateCustomerInput>> = {
      needs: { action: 'update', subject: 'Customer' },
      description:
        'Propose changing some fields of a customer (id from search_customers), or adding or replacing its addresses. The user confirms it in the UI.',
      inputSchema: updateCustomerInput,
      prepare: async ({ id, changes: input }, locale) => {
        const current = await this.customers.get(id);
        const currentBody = customerBody(current);
        const { addresses, ...fields } = input;
        const newAddresses = addresses?.map(addressBody);
        const changes = newAddresses ? { ...fields, addresses: newAddresses } : fields;
        const body = {
          ...currentBody,
          ...fields,
          addresses: mergeAddresses(currentBody.addresses as CustomerAddressBody[], newAddresses ?? []),
        };
        const parsed = customerBodySchema.safeParse(body);
        return parsed.success ? { id, name: current.name, changes, body } : issues(parsed.error, locale);
      },
      run: async (payload, actor) => {
        const id = Number(payload.id);
        await this.customers.update(id, customerBodySchema.parse(payload.body), actor);
        return { resource: 'customers', id };
      },
    };

    const createActivityInput = z.object({
      name: z.string().max(255),
      type: z.enum(ACTIVITY_TYPES),
      dueDate: z.string().max(10).optional().describe('YYYY-MM-DD'),
      notes: z.string().max(4000).optional(),
    });
    const createActivity: WriteTool<z.infer<typeof createActivityInput>> = {
      needs: { action: 'create', subject: 'Activity' },
      description: 'Propose creating an activity (call, email, meeting or task). The user confirms it in the UI.',
      inputSchema: createActivityInput,
      prepare: async (input, locale) => {
        const parsed = activityBodySchema.safeParse(input);
        return parsed.success ? { body: input } : issues(parsed.error, locale);
      },
      run: async (payload, actor) => {
        const created = await this.activities.create(activityBodySchema.parse(payload.body), actor);
        return { resource: 'activities', id: created.id };
      },
    };

    const closeActivityInput = z.object({ id: z.int().positive() });
    const closeActivity: WriteTool<z.infer<typeof closeActivityInput>> = {
      needs: { action: 'changeStatus', subject: 'Activity' },
      description:
        'Propose marking an open activity (a call, email, meeting or task; never a sales order) as done. The user confirms it in the UI.',
      inputSchema: closeActivityInput,
      prepare: async ({ id }) => {
        const activity = await this.activities.get(id);
        return activity.status === 'open' ? { id, name: activity.name } : `Activity ${id} is already closed`;
      },
      run: async (payload, actor) => {
        const id = Number(payload.id);
        await this.activities.changeActivityStatus(id, 'closed', actor);
        return { resource: 'activities', id };
      },
    };

    return {
      propose_create_customer: erase(createCustomer),
      propose_update_customer: erase(updateCustomer),
      propose_create_activity: erase(createActivity),
      propose_close_activity: erase(closeActivity),
    };
  }
}
