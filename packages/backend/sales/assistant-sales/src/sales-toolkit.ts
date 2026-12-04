import { Injectable } from '@nestjs/common';
import { tool, type Tool } from 'ai';
import { z } from 'zod';
import {
  clip,
  day,
  erase,
  id,
  issues,
  limit,
  resolve,
  type AssistantToolkit,
  type ReadToolName,
  type WriteTool,
  type WriteToolName,
} from '@dafne/backend-assistant';
import { CustomersService } from '@dafne/backend-customers';
import { ProductsService } from '@dafne/backend-products';
import { QuotationsService } from '@dafne/backend-quotations';
import { SalesOrdersService } from '@dafne/backend-sales-orders';
import { SalesOrderTypesService } from '@dafne/backend-sales-order-types';
import {
  listQuotationsQuerySchema,
  listSalesOrdersQuerySchema,
  QUOTATION_STATUSES,
  quotationBodySchema,
  SALES_ORDER_STATUSES,
  salesOrderBodySchema,
} from '@dafne/contracts';

/**
 * The sales tools of the assistant: sales orders and quotations, to read,
 * create and move along (AssistantSalesModule adds them). They find the
 * customers and products by name through the core services.
 */
@Injectable()
export class SalesAssistantToolkit implements AssistantToolkit {
  constructor(
    private readonly customers: CustomersService,
    private readonly products: ProductsService,
    private readonly salesOrders: SalesOrdersService,
    private readonly salesOrderTypes: SalesOrderTypesService,
    private readonly quotations: QuotationsService,
  ) {}

  readTools(): Partial<Record<ReadToolName, Tool>> {
    return {
    list_sales_orders: tool({
      description:
        'Sales orders, newest first, optionally of one customer (customerId from search_customers) and/or in one status. `total` is how many match: use it to answer "how many".',
      inputSchema: z.object({
        customerId: id.optional(),
        status: z.enum(SALES_ORDER_STATUSES).optional(),
        limit,
      }),
      execute: async ({ customerId, status, limit: max }) => {
        const page = await this.salesOrders.list(
          listSalesOrdersQuerySchema.parse({
            customerId: customerId === undefined ? undefined : String(customerId),
            status,
            limit: max ?? 10,
          }),
        );
        return {
          total: page.total,
          items: page.items.map((o) => ({
            id: o.id,
            status: o.status,
            customer: o.customer,
            type: o.type.description,
            createdAt: day(o.createdAt),
          })),
        };
      },
    }),

    get_sales_order: tool({
      description: 'One sales order with its lines (products and quantities), by id.',
      inputSchema: z.object({ id }),
      execute: async ({ id: orderId }) => {
        const o = await this.salesOrders.get(orderId);
        return {
          id: o.id,
          status: o.status,
          customer: o.customer,
          type: o.type.description,
          notes: clip(o.notes),
          createdAt: day(o.createdAt),
          items: o.items.map((i) => ({ position: i.position, product: i.product, quantity: i.quantity, unit: i.uomId, price: i.price })),
        };
      },
    }),

    list_quotations: tool({
      description:
        'Quotations, newest first, optionally of one customer (customerId from search_customers) and/or in one status. `total` is how many match: use it to answer "how many".',
      inputSchema: z.object({
        customerId: id.optional(),
        status: z.enum(QUOTATION_STATUSES).optional(),
        limit,
      }),
      execute: async ({ customerId, status, limit: max }) => {
        const page = await this.quotations.list(
          listQuotationsQuerySchema.parse({
            customerId: customerId === undefined ? undefined : String(customerId),
            status,
            limit: max ?? 10,
          }),
        );
        return {
          total: page.total,
          items: page.items.map((o) => ({
            id: o.id,
            status: o.status,
            customer: o.customer,
            type: o.type.description,
            createdAt: day(o.createdAt),
          })),
        };
      },
    }),

    get_quotation: tool({
      description: 'One quotation with its lines (products and quantities), by id.',
      inputSchema: z.object({ id }),
      execute: async ({ id: quotationId }) => {
        const o = await this.quotations.get(quotationId);
        return {
          id: o.id,
          status: o.status,
          customer: o.customer,
          type: o.type.description,
          notes: clip(o.notes),
          createdAt: day(o.createdAt),
          items: o.items.map((i) => ({ position: i.position, product: i.product, quantity: i.quantity, unit: i.uomId, price: i.price })),
        };
      },
    }),
    };
  }

  writeTools(): Partial<Record<WriteToolName, WriteTool<unknown>>> {
    const changeOrderStatusInput = z.object({ id: z.int().positive(), status: z.enum(SALES_ORDER_STATUSES) });
    const changeOrderStatus: WriteTool<z.infer<typeof changeOrderStatusInput>> = {
      needs: { action: 'changeStatus', subject: 'SalesOrder' },
      description:
        'Propose moving a sales order to another status, e.g. "segna come completato l\'ordine 10" is status completed. The user confirms it in the UI; the order rules may still refuse it.',
      inputSchema: changeOrderStatusInput,
      prepare: async ({ id, status }) => {
        const order = await this.salesOrders.get(id);
        return order.status === status
          ? `Order ${id} is already ${status}`
          : { id, customer: order.customer.name, from: order.status, status };
      },
      run: async (payload, actor) => {
        const id = Number(payload.id);
        const status = z.enum(SALES_ORDER_STATUSES).parse(payload.status);
        await this.salesOrders.changeSalesOrderStatus(id, status, actor);
        return { resource: 'sales-orders', id };
      },
    };

    const createOrderInput = z.object({
      customer: z.string().min(1).max(255).describe('The customer: its name as the user said it, or its id'),
      items: z
        .array(
          z.object({
            product: z.string().min(1).max(255).describe('The product: its name as the user said it, or its id'),
            quantity: z.number().positive(),
          }),
        )
        .min(1)
        .max(50),
      // Loose on purpose: small models fill it with guesses, checked below.
      typeId: z.string().max(100).optional().describe('Only if the user named an order type; usually leave it out'),
      notes: z.string().max(4000).optional(),
    });

    const createQuotationInput = z.object({
      customer: z.string().min(1).max(255).describe('The customer: its name as the user said it, or its id'),
      items: z
        .array(
          z.object({
            product: z.string().min(1).max(255).describe('The product: its name as the user said it, or its id'),
            quantity: z.number().positive(),
          }),
        )
        .min(1)
        .max(50),
      // Loose on purpose: small models fill it with guesses, checked below.
      typeId: z.string().max(100).optional().describe('Only if the user named an order type; usually leave it out'),
      notes: z.string().max(4000).optional(),
    });

    const createOrder: WriteTool<z.infer<typeof createOrderInput>> = {
      needs: { action: 'create', subject: 'SalesOrder' },
      description:
        'Propose a new sales order (draft) for a customer, with its products and quantities, named as the user named them (the tool finds them). The user confirms it in the UI.',
      inputSchema: createOrderInput,
      prepare: async ({ customer: customerName, items, typeId, notes }, locale) => {
        const customer = await resolve('customer', customerName, async (search) =>
          (await this.customers.list({ search, limit: 10 })).items,
        );
        if (typeof customer === 'string') {
          return customer;
        }
        const products: { id: number; name: string }[] = [];
        for (const item of items) {
          const product = await resolve('product', item.product, async (search) =>
            /^\d+$/.test(search)
              ? [await this.products.get(Number(search))]
              : (await this.products.list({ name: search, limit: 10 })).items,
          );
          if (typeof product === 'string') {
            return product;
          }
          products.push(product);
        }
        const customerId = customer.id;
        const types = (await this.salesOrderTypes.list({ active: 'true', limit: 50 })).items;
        // An unknown type (often a guess) falls back to the only active one.
        const type =
          types.find((t) => t.id.toLowerCase() === typeId?.trim().toLowerCase()) ??
          (types.length === 1 ? types[0] : undefined);
        if (!type) {
          return `Ask the user which order type to use: ${types.map((t) => `${t.id} (${t.description})`).join(', ')}`;
        }
        const body = {
          customerId,
          typeId: type.id,
          notes: notes ?? null,
          items: items.map((item, i) => ({ productId: products[i]!.id, quantity: item.quantity, position: i + 1 })),
        };
        const parsed = salesOrderBodySchema.safeParse(body);
        if (!parsed.success) {
          return issues(parsed.error, locale);
        }
        return {
          body,
          customer: customer.name,
          type: type.description,
          lines: items.map((item, i) => ({ product: products[i]!.name, quantity: item.quantity })),
        };
      },
      run: async (payload, actor) => {
        const created = await this.salesOrders.create(salesOrderBodySchema.parse(payload.body), actor);
        return { resource: 'sales-orders', id: created.id };
      },
    };

    const createQuotation: WriteTool<z.infer<typeof createQuotationInput>> = {
      needs: { action: 'create', subject: 'Quotation' },
      description:
        'Propose a new quotation (draft) for a customer, with its products and quantities, named as the user named them (the tool finds them). The user confirms it in the UI.',
      inputSchema: createQuotationInput,
      prepare: async ({ customer: customerName, items, typeId, notes }, locale) => {
        const customer = await resolve('customer', customerName, async (search) =>
          (await this.customers.list({ search, limit: 10 })).items,
        );
        if (typeof customer === 'string') {
          return customer;
        }
        const products: { id: number; name: string }[] = [];
        for (const item of items) {
          const product = await resolve('product', item.product, async (search) =>
            /^\d+$/.test(search)
              ? [await this.products.get(Number(search))]
              : (await this.products.list({ name: search, limit: 10 })).items,
          );
          if (typeof product === 'string') {
            return product;
          }
          products.push(product);
        }
        const customerId = customer.id;
        const types = (await this.salesOrderTypes.list({ active: 'true', limit: 50 })).items;
        // An unknown type (often a guess) falls back to the only active one.
        const type =
          types.find((t) => t.id.toLowerCase() === typeId?.trim().toLowerCase()) ??
          (types.length === 1 ? types[0] : undefined);
        if (!type) {
          return `Ask the user which order type to use: ${types.map((t) => `${t.id} (${t.description})`).join(', ')}`;
        }
        const body = {
          customerId,
          typeId: type.id,
          notes: notes ?? null,
          items: items.map((item, i) => ({ productId: products[i]!.id, quantity: item.quantity, position: i + 1 })),
        };
        const parsed = quotationBodySchema.safeParse(body);
        if (!parsed.success) {
          return issues(parsed.error, locale);
        }
        return {
          body,
          customer: customer.name,
          type: type.description,
          lines: items.map((item, i) => ({ product: products[i]!.name, quantity: item.quantity })),
        };
      },
      run: async (payload, actor) => {
        const created = await this.quotations.create(quotationBodySchema.parse(payload.body), actor);
        return { resource: 'quotations', id: created.id };
      },
    };

    return {
      propose_change_sales_order_status: erase(changeOrderStatus),
      propose_create_sales_order: erase(createOrder),
      propose_create_quotation: erase(createQuotation),
    };
  }
}
