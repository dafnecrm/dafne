import type { Tool } from 'ai';
import type { AssistantAction } from '@dafne/contracts';
import { AssistantTools, AssistantToolsRegistry } from '@dafne/backend-assistant';
import { abilityFor } from '@dafne/permissions';
import { SalesAssistantToolkit } from './sales-toolkit.js';

const everything = abilityFor({ admin: true, permissions: [] });

const options = { toolCallId: 'call-1', messages: [] } as never;
const run = (tool: Tool | undefined, input: unknown) => tool!.execute!(input as never, options);

function setup() {
  const customers = { list: vi.fn(), get: vi.fn() };
  const products = { list: vi.fn(), get: vi.fn() };
  const salesOrders = { list: vi.fn(), get: vi.fn(), changeSalesOrderStatus: vi.fn() };
  const salesOrderTypes = { list: vi.fn() };
  const quotations = { list: vi.fn(), get: vi.fn() };
  const registry = new AssistantToolsRegistry();
  registry.add(
    new SalesAssistantToolkit(
      customers as never,
      products as never,
      salesOrders as never,
      salesOrderTypes as never,
      quotations as never,
    ),
  );
  const tools = new AssistantTools(registry);
  const propose = vi.fn(async (kind: string, toolCallId: string, payload: Record<string, unknown>) => ({
    id: 7,
    conversationId: 1,
    kind,
    payload,
    status: 'pending',
    result: null,
    createdAt: new Date(),
    decidedAt: null,
  }) as AssistantAction);
  return { customers, products, salesOrders, salesOrderTypes, quotations, tools, propose };
}

describe('list_sales_orders', () => {
  it('counts open orders of a customer through the orders list', async () => {
    const { tools, salesOrders, propose } = setup();
    salesOrders.list.mockResolvedValue({ items: [], total: 3, limit: 1, offset: 0 });
    const set = tools.build(['list_sales_orders'], { conversationId: 1, locale: 'it', propose, ability: everything });

    await expect(run(set.list_sales_orders, { customerId: 42, status: 'open', limit: 1 })).resolves.toEqual({
      total: 3,
      items: [],
    });
    expect(salesOrders.list).toHaveBeenCalledWith({ customerId: '42', status: 'open', limit: 1 });
  });
});

describe('propose_create_sales_order', () => {
  it('proposes a draft order with the only active type and numbered lines', async () => {
    const { tools, customers, products, salesOrderTypes, salesOrders, propose } = setup();
    customers.list.mockResolvedValue({ items: [{ id: 1, name: 'Panineto Srl' }], total: 1 });
    salesOrderTypes.list.mockResolvedValue({ items: [{ id: 'STD', description: 'Standard' }], total: 1 });
    products.list.mockImplementation(async ({ name }: { name: string }) => ({
      items: [{ id: name === 'insalata' ? 5 : 6, name: name === 'insalata' ? 'Insalata' : 'Artemisia' }],
      total: 1,
    }));
    const set = tools.build(['propose_create_sales_order'], { conversationId: 1, locale: 'it', propose, ability: everything });

    await run(set.propose_create_sales_order, {
      customer: 'panineto srl',
      items: [{ product: 'insalata', quantity: 10 }, { product: 'artemisia', quantity: 9 }],
    });
    expect(propose).toHaveBeenCalledWith('propose_create_sales_order', 'call-1', {
      body: {
        customerId: 1,
        typeId: 'STD',
        notes: null,
        items: [
          { productId: 5, quantity: 10, position: 1 },
          { productId: 6, quantity: 9, position: 2 },
        ],
      },
      customer: 'Panineto Srl',
      type: 'Standard',
      lines: [{ product: 'Insalata', quantity: 10 }, { product: 'Artemisia', quantity: 9 }],
    });
    expect(salesOrders).not.toHaveProperty('create');
  });

  it('asks which type when several are active', async () => {
    const { tools, customers, products, salesOrderTypes, propose } = setup();
    customers.list.mockResolvedValue({ items: [{ id: 1, name: 'Panineto Srl' }], total: 1 });
    products.list.mockResolvedValue({ items: [{ id: 5, name: 'Insalata' }], total: 1 });
    salesOrderTypes.list.mockResolvedValue({
      items: [{ id: 'STD', description: 'Standard' }, { id: 'URG', description: 'Urgente' }],
      total: 2,
    });
    const set = tools.build(['propose_create_sales_order'], { conversationId: 1, locale: 'it', propose, ability: everything });

    const result = await run(set.propose_create_sales_order, { customer: 'Panineto Srl', items: [{ product: 'Insalata', quantity: 1 }] });
    expect(result).toMatchObject({ proposed: false, error: expect.stringContaining('URG') });
    expect(propose).not.toHaveBeenCalled();
  });

  it('asks which customer when the name matches several', async () => {
    const { tools, customers, propose } = setup();
    customers.list.mockResolvedValue({ items: [{ id: 1, name: 'Rossi Srl' }, { id: 2, name: 'Rossi Mario' }], total: 2 });
    const set = tools.build(['propose_create_sales_order'], { conversationId: 1, locale: 'it', propose, ability: everything });

    const result = await run(set.propose_create_sales_order, { customer: 'Rossi', items: [{ product: 'Insalata', quantity: 1 }] });
    expect(result).toMatchObject({ proposed: false, error: expect.stringContaining('Rossi Mario') });
  });
});
