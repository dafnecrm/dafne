import { logger } from '@nx/devkit';
import { parse } from 'jsonc-parser';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushChanges } from 'nx/src/generators/tree.js';
import backendAppGenerator from '../src/generators/backend-app/generator.ts';
import backendAreaGenerator from '../src/generators/backend-area/generator.ts';
import backendChangelogGenerator from '../src/generators/backend-changelog/generator.ts';
import backendFsmGenerator from '../src/generators/backend-fsm/generator.ts';
import backendLibGenerator from '../src/generators/backend-lib/generator.ts';
import backendResourceGenerator from '../src/generators/backend-resource/generator.ts';
import contractGenerator from '../src/generators/contract/generator.ts';
import contractSyncGenerator from '../src/generators/contract-sync/generator.ts';
import frontendAppGenerator from '../src/generators/frontend-app/generator.ts';
import frontendDataGenerator from '../src/generators/frontend-data/generator.ts';
import frontendDetailGenerator from '../src/generators/frontend-detail/generator.ts';
import frontendLibGenerator from '../src/generators/frontend-lib/generator.ts';
import frontendListGenerator from '../src/generators/frontend-list/generator.ts';
import frontendNavGenerator from '../src/generators/frontend-nav/generator.ts';
import frontendResourceGenerator from '../src/generators/frontend-resource/generator.ts';
import frontendResourceSyncGenerator from '../src/generators/frontend-resource-sync/generator.ts';
import removeBackendDbColumnGenerator from '../src/generators/remove-backend-db-column/generator.ts';
import { addField } from '../src/fields/operations.ts';
import { parseFieldSpec } from '../src/fields/parse.ts';
import { resolveTarget } from '../src/generators/frontend-pieces.ts';
import { resourceNames } from '../src/core/names.ts';
import { backendApps, frontendApps, schemaPackages } from '../src/core/workspace.ts';
import { diskChanges, diskTree, fixtureCopy, reader } from './helpers.ts';

let root: string;
let read: (path: string) => string;

/** Runs a generator on the fixture copy and writes the result, as `nx g` does. */
async function generate<T>(generator: (tree: ReturnType<typeof diskTree>, options: T) => Promise<unknown>, options: T) {
  const tree = diskTree(root);
  await generator(tree, options);
  const changes = tree.listChanges();
  flushChanges(root, changes);
  return changes.map((change) => `${change.type} ${change.path}`);
}

beforeEach(() => {
  root = fixtureCopy('generators');
  read = reader(root);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('backend-resource', () => {
  it('generates and wires the contract, table, lib, service and controller', async () => {
    const changes = await generate(backendResourceGenerator, { name: 'invoice' });
    expect(changes).toEqual(
      expect.arrayContaining([
        'CREATE packages/contracts/src/sales/invoices.ts',
        'CREATE packages/backend/sales/database-sales/src/tables/invoices.ts',
        'CREATE packages/backend/sales/invoices/package.json',
        'CREATE packages/backend/sales/invoices/src/invoices.service.ts',
        'CREATE packages/backend/sales/invoices/src/invoices.controller.ts',
        'UPDATE apps/sales/api/src/sales-api.module.ts',
        'UPDATE packages/backend/sales/database-sales/src/schema.ts',
        'CREATE packages/contracts/src/sales/index.ts',
        'UPDATE packages/contracts/src/index.ts',
      ]),
    );
    expect(read('apps/sales/api/package.json')).toContain('"@dafne/backend-invoices": "workspace:*"');
    expect(read('apps/sales/api/src/sales-api.module.ts')).toContain('InvoicesModule');
    expect(read('tsconfig.json')).toContain('./packages/backend/sales/invoices');
    const module = read('packages/backend/sales/invoices/src/invoices.module.ts');
    expect(module).toContain('controllers: [InvoicesController]');
    expect(module).toContain('providers: [InvoicesService]');
    expect(read('packages/contracts/src/messages/en.ts')).toContain('Invoice not found');
    // Only an identity id: no sample field.
    const table = read('packages/backend/sales/database-sales/src/tables/invoices.ts');
    expect(table).toContain("id: serial('id').primaryKey()");
    expect(table).not.toMatch(/\bname:/);
    expect(read('packages/contracts/src/sales/invoices.ts')).toMatch(/invoiceBodySchema = z\.strictObject\(\{\}\)[\s\S]*id: number;/);
    expect(read('packages/backend/sales/invoices/src/invoices.controller.ts')).toContain("@Param('id', IdPipe) id: number");
  });

  it('puts a resource of another area in its lib folder and its schema package', async () => {
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    await generate(backendResourceGenerator, { name: 'warehouse', area: 'core' });
    // A core lib reads core tables, which sales-api's database has too.
    expect(warn.mock.calls.flat().join('\n')).not.toMatch(/not the core ones/);
    warn.mockRestore();
    const table = read('packages/backend/core/database-core/src/tables/warehouses.ts');
    expect(table).toContain("import { coreSchema } from './core.js';");
    expect(table).toContain('export const warehouse = coreSchema.table(');
    // Its relations go with core's, which the sales schema merges too.
    expect(read('packages/backend/core/database-core/src/schema.ts')).toMatch(/coreRelationParts = \[[^\]]*warehouseRelations/);
    const pkg = JSON.parse(read('packages/backend/core/warehouses/package.json'));
    expect(pkg.dependencies['@dafne/backend-database-core']).toBe('workspace:*');
    expect(pkg.nx.tags).toEqual(['scope:backend', 'area:core']);
    expect(read('packages/backend/core/warehouses/src/warehouses.service.ts')).toContain("from '@dafne/backend-database-core';");
    expect(read('packages/backend/core/warehouses/tsconfig.json')).toContain('"../../platform/crud"');
  });

  it('refuses an area without tables', async () => {
    await expect(generate(backendResourceGenerator, { name: 'widget', area: 'platform' })).rejects.toThrow(/has no tables/);
  });

  it('adds the fields to the table, the contract, the service and the specs', async () => {
    await generate(backendResourceGenerator, {
      name: 'invoice',
      fields: ['number:string:length=20:required:unique', 'status:enum:values=draft|sent|paid:default=draft', 'customer:ref:to=customers'],
    });
    const table = read('packages/backend/sales/database-sales/src/tables/invoices.ts');
    expect(table).toContain("number: varchar('number', { length: 20 }).notNull().unique()");
    expect(table).toMatch(/text\('status', \{ enum: \['draft', 'sent', 'paid'\] \}\)\.default\(\s*'draft',?\s*\)/);
    expect(table).toContain('customerId:');
    const contract = read('packages/contracts/src/sales/invoices.ts');
    expect(contract).toContain("number: requiredText(20, msg('invoices.number.required'))");
    expect(contract).toContain('INVOICE_STATUSES');
    expect(contract).toContain("customerId: optionalId(msg('invoices.customerId.required'))");
    expect(read('packages/backend/sales/invoices/src/invoices.service.ts')).toContain('number: body.number');
    // parse() gives null for the optional fields a sample leaves out.
    expect(read('packages/contracts/src/sales/invoices.spec.ts')).toMatch(/number: 'Number',\s*status: null,\s*customerId: null/);
  });

  it('makes a uuid id, picked by the database, that a key to the resource follows', async () => {
    await generate(backendResourceGenerator, { name: 'payment', idType: 'uuid' });
    const table = read('packages/backend/sales/database-sales/src/tables/payments.ts');
    expect(table).toContain("id: uuid('id').primaryKey().defaultRandom()");
    expect(table).toMatch(/import \{[^}]*\buuid\b[^}]*\} from 'drizzle-orm\/pg-core'/);
    const contract = read('packages/contracts/src/sales/payments.ts');
    expect(contract).toContain('id: string;');
    expect(contract).toContain('[0-9a-fA-F]{8}-');
    const service = read('packages/backend/sales/payments/src/payments.service.ts');
    expect(service).toContain('get(id: string, db: Executor = this.db)');
    expect(service).toContain('id: String,');
    expect(read('packages/backend/sales/payments/src/payments.controller.ts')).toContain("@Param('id', UuidPipe) id: string");
    expect(read('packages/backend/sales/payments/src/payments.service.spec.ts')).toContain("'00000000-0000-4000-8000-000000000001'");

    await generate(backendResourceGenerator, { name: 'refund', fields: ['payment:ref:to=payments:required'] });
    expect(read('packages/backend/sales/database-sales/src/tables/refunds.ts')).toContain("paymentId: uuid('payment_id')");
    const refunds = read('packages/contracts/src/sales/refunds.ts');
    expect(refunds).toContain("paymentId: requiredUuid(msg('refunds.paymentId.required'))");
    expect(refunds).toMatch(/import \{[^}]*requiredUuid[^}]*\} from '\.\.\/common\.ts'/);
    expect(read('packages/backend/sales/refunds/src/refunds.service.spec.ts')).toContain("paymentId: '00000000-0000-4000-8000-000000000001'");
  });

  it('makes a varchar id of the length given, picked by the client', async () => {
    await generate(backendResourceGenerator, { name: 'voucher', idType: 'varchar', idLength: 12 });
    const table = read('packages/backend/sales/database-sales/src/tables/vouchers.ts');
    expect(table).not.toMatch(/randomUUID|\$defaultFn/);
    expect(table).toMatch(/id: varchar\('id', \{ length: 12 \}\)\.primaryKey\(\)/);
    const contract = read('packages/contracts/src/sales/vouchers.ts');
    expect(contract).toContain('id: z.string().max(12).optional()');
    // In the body: the client picks it.
    expect(contract).toMatch(/voucherBodySchema = z\.strictObject\(\{\s*id: requiredText\(12, msg\('vouchers\.id\.required'\)\)/);
    const service = read('packages/backend/sales/vouchers/src/vouchers.service.ts');
    expect(service).toMatch(/\.values\(\{\s*id: body\.id,/);
    // Set on create only.
    expect(service).not.toMatch(/\.set\(\{[^}]*id: body\.id/);
    expect(service).toContain(".catch(rethrowTakenId)");
    expect(service).toContain('const rethrowTakenId = rethrowPostgresError([');
    expect(service).toContain("constraint: 'voucher_pkey'");
    expect(read('packages/contracts/src/messages/en.ts')).toMatch(/id: \{[^}]*taken: 'This id is already in use'/);
    expect(read('packages/backend/sales/vouchers/src/vouchers.controller.ts')).toContain("@Param('id', new TextIdPipe(12)) id: string");
  });

  it('keeps a varchar id the sync reads in the filters', async () => {
    await generate(backendResourceGenerator, { name: 'voucher', idType: 'varchar', idLength: 40, fields: ['code:string:required'] });
    const contract = read('packages/contracts/src/sales/vouchers.ts');
    expect(contract).toContain('id: z.string().max(40).optional()');
    expect(contract).toContain("VOUCHER_FILTER_FIELDS = ['id', 'code']");
  });

  it('puts the module in a folder of an existing lib (lib)', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    const changes = await generate(backendResourceGenerator, { name: 'invoice-line', lib: 'invoices', fields: ['name:string:required'] });
    const dir = 'packages/backend/sales/invoices/src/invoice-lines';
    expect(changes).toEqual(
      expect.arrayContaining([
        `CREATE ${dir}/invoice-lines.module.ts`,
        `CREATE ${dir}/invoice-lines.service.ts`,
        `CREATE ${dir}/invoice-lines.service.spec.ts`,
        `CREATE ${dir}/invoice-lines.controller.ts`,
      ]),
    );
    expect(changes).not.toContain('CREATE packages/backend/sales/invoice-lines/package.json');
    const index = read('packages/backend/sales/invoices/src/index.ts');
    expect(index).toContain("export * from './invoice-lines/invoice-lines.module.js';");
    expect(index).toContain("export * from './invoice-lines/invoice-lines.service.js';");
    // Each service names its page size: no clash in the lib's index.
    expect(read(`${dir}/invoice-lines.service.ts`)).toContain('export const INVOICE_LINES_DEFAULT_PAGE_SIZE = 20;');
    const module = read(`${dir}/invoice-lines.module.ts`);
    expect(module).toContain('controllers: [InvoiceLinesController]');
    expect(module).toContain('providers: [InvoiceLinesService]');
    expect(read(`${dir}/invoice-lines.service.ts`)).toContain('name: body.name');
    const app = read('apps/sales/api/src/sales-api.module.ts');
    expect(app).toMatch(/import \{[^}]*\bInvoiceLinesModule\b[^}]*\} from '@dafne\/backend-invoices'/);
    expect(app).toMatch(/imports: \[[\s\S]*InvoiceLinesModule/);
    expect(read('apps/sales/api/package.json')).not.toContain('@dafne/backend-invoice-lines');
    expect(read('tsconfig.json')).not.toContain('./packages/backend/sales/invoice-lines');
  });

  it('adds what a generated lib depends on to the lib it goes into', async () => {
    await generate(backendLibGenerator, { name: 'billing' });
    await generate(backendResourceGenerator, { name: 'invoice', lib: 'billing' });
    const pkg = JSON.parse(read('packages/backend/sales/billing/package.json')) as Record<string, Record<string, string>>;
    expect(pkg.dependencies).toMatchObject({ '@dafne/backend-session': 'workspace:*', '@dafne/contracts': 'workspace:*', 'drizzle-orm': 'catalog:' });
    expect(pkg.devDependencies).toMatchObject({ '@nestjs/testing': 'catalog:' });
    expect(read('apps/sales/api/package.json')).toContain('"drizzle-orm": "catalog:"');
  });

  it('rejects a lib that does not exist', async () => {
    await expect(generate(backendResourceGenerator, { name: 'invoice', lib: 'billing' })).rejects.toThrow(/isn't a backend lib/);
  });

  it('rejects an unknown id type, and a length without a varchar id', async () => {
    await expect(generate(backendResourceGenerator, { name: 'invoice', idType: 'bigint' })).rejects.toThrow(/isn't one of/);
    await expect(generate(backendResourceGenerator, { name: 'invoice', idType: 'uuid', idLength: 10 })).rejects.toThrow(/only for a varchar id/);
  });

  it('refuses a resource that exists', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    await expect(generate(backendResourceGenerator, { name: 'invoices' })).rejects.toThrow(/already exists/);
  });
});

describe('backend-changelog', () => {
  const dir = 'packages/backend/sales/invoices/src';
  const migrations = 'packages/backend/platform/database-changelog/migrations';
  const partitions = () => readdirSync(join(root, migrations)).filter((m) => m.endsWith('_changelog-invoices'));

  it('logs the body fields, wires the module, the service, the controller and the packages', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['number:string:required', 'notes:text'] });
    const changes = await generate(backendChangelogGenerator, { name: 'invoices' });
    expect(changes).toContain(`CREATE ${dir}/invoice.changelog.ts`);
    const changelog = read(`${dir}/invoice.changelog.ts`);
    expect(changelog).toContain("export const INVOICES_RESOURCE = 'invoices';");
    expect(changelog).toMatch(/INVOICE_CHANGELOG: ChangelogOptions<InvoiceDetail> = \{\s*fields: \['number', 'notes'\]/);
    const module = read(`${dir}/invoices.module.ts`);
    expect(module).toMatch(/ChangelogModule\.forFeature<InvoiceDetail>\(\s*INVOICES_RESOURCE,\s*INVOICE_CHANGELOG,?\s*\)/);
    expect(module).toContain("import type { InvoiceDetail } from '@dafne/contracts';");
    expect(module).toMatch(/imports: \[[^\]]*ChangelogModule,/);
    expect(read(`${dir}/invoices.service.ts`)).toContain('registry.for(INVOICES_RESOURCE, {');
    const controller = read(`${dir}/invoices.controller.ts`);
    expect(controller).toContain("@Get(':id/changes')");
    expect(controller).toContain('private readonly changelog: ChangelogService');
    expect(controller).toContain('return this.changelog.list(INVOICES_RESOURCE, id, query);');
    expect(controller).toMatch(/type ListChangesQuery/);
    expect(read(`${dir}/index.ts`)).toContain("export * from './invoice.changelog.js';");
    expect(read('packages/backend/sales/invoices/package.json')).toContain('"@dafne/backend-changelog": "workspace:*"');
    expect(read('packages/backend/sales/invoices/tsconfig.json')).toContain('"../../platform/changelog"');
    const app = read('apps/sales/api/package.json');
    expect(app).toContain('"@dafne/backend-changelog": "workspace:*"');
    expect(app).toContain('"@dafne/backend-database-changelog": "workspace:*"');
    expect(read('tsconfig.json')).toContain('./packages/backend/platform/database-changelog');
    expect(partitions()).toEqual([]);
  });

  it('is idempotent, and adds only the partition to a logged resource, moving its rows', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(backendChangelogGenerator, { name: 'invoice' });
    const controller = read(`${dir}/invoices.controller.ts`);
    const changes = await generate(backendChangelogGenerator, { name: 'invoice', partition: true });
    expect(read(`${dir}/invoices.controller.ts`)).toBe(controller);
    expect(changes.every((c) => c.includes(migrations))).toBe(true);
    const [folder] = partitions();
    const sql = read(`${migrations}/${folder}/migration.sql`);
    expect(sql).toContain('CREATE TABLE "changelog"."change_invoices" PARTITION OF "changelog"."change" FOR VALUES IN (\'invoices\');');
    expect(sql).toContain('DETACH PARTITION "changelog"."change_default"');
    const init = JSON.parse(read(`${migrations}/20261112140626_init/snapshot.json`)) as { id: string };
    expect((JSON.parse(read(`${migrations}/${folder}/snapshot.json`)) as { prevIds: string[] }).prevIds).toEqual([init.id]);
    // Once.
    await generate(backendChangelogGenerator, { name: 'invoice', partition: true });
    expect(partitions()).toHaveLength(1);
  });

  it('comes with a new resource (changelog), its partition in one statement', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', changelog: true, partition: true });
    expect(read(`${dir}/invoices.module.ts`)).toContain('ChangelogModule.forFeature<InvoiceDetail>');
    const sql = read(`${migrations}/${partitions()[0]}/migration.sql`);
    expect(sql).toContain('FOR VALUES IN (\'invoices\')');
    expect(sql).not.toContain('DETACH');
  });

  it('works on a resource in another lib', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(backendResourceGenerator, { name: 'invoice-line', lib: 'invoices', changelog: true });
    expect(read(`${dir}/invoice-lines/invoice-lines.module.ts`)).toContain('INVOICE_LINES_RESOURCE');
    expect(read(`${dir}/index.ts`)).toContain("export * from './invoice-lines/invoice-line.changelog.js';");
  });

  it('refuses a resource that does not exist, naming the closest one, and a partition without changelog', async () => {
    await expect(generate(backendChangelogGenerator, { name: 'invoice' })).rejects.toThrow(/No resource "invoice".*backend-resource <name> --changelog/);
    await generate(backendResourceGenerator, { name: 'invoice' });
    await expect(generate(backendChangelogGenerator, { name: 'invoicessss' })).rejects.toThrow(
      /No resource "invoicessss": there is no service for [a-z-]+\. Did you mean "invoices"\? Resources: invoices\./,
    );
    expect(partitions()).toEqual([]);
    await expect(generate(backendResourceGenerator, { name: 'payment', partition: true })).rejects.toThrow(/only with changelog/);
  });

  it('explains that users are logged by @dafne/backend-auth', async () => {
    await expect(generate(backendChangelogGenerator, { name: 'user' })).rejects.toThrow(/Users are logged already.*@dafne\/backend-auth/);
  });
});

describe('the backend app of an existing resource', () => {
  const setup = async () => {
    await generate(backendAppGenerator, { name: 'reports', area: 'sales' });
    await generate(backendResourceGenerator, { name: 'invoice', app: 'reports' });
  };

  it('is the one its lib is wired into, for the change log and the state machine', async () => {
    await setup();
    await generate(backendChangelogGenerator, { name: 'invoices' });
    await generate(backendFsmGenerator, { name: 'invoices', statuses: 'draft,sent' });
    const reports = read('apps/reports/package.json');
    expect(reports).toContain('"@dafne/backend-changelog"');
    expect(reports).toContain('"@dafne/backend-fsm"');
    const sales = read('apps/sales/api/package.json');
    expect(sales).not.toContain('"@dafne/backend-changelog"');
    expect(sales).not.toContain('"@dafne/backend-fsm"');
  });

  it('must be given when the lib is in several apps', async () => {
    await setup();
    const pkg = join(root, 'apps/sales/api/package.json');
    const json = JSON.parse(readFileSync(pkg, 'utf8'));
    json.dependencies['@dafne/backend-invoices'] = 'workspace:*';
    writeFileSync(pkg, JSON.stringify(json, null, 2));
    await expect(generate(backendChangelogGenerator, { name: 'invoices' })).rejects.toThrow('invoices is in reports, sales-api: pass --app.');
    await generate(backendChangelogGenerator, { name: 'invoices', app: 'reports' });
    expect(read('apps/reports/package.json')).toContain('"@dafne/backend-changelog"');
  });
});

describe('backend-fsm', () => {
  const dir = 'packages/backend/sales/invoices/src';

  it('adds the status column, the contract, the states, the transition and the wiring', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['number:string:required'] });
    const changes = await generate(backendFsmGenerator, { name: 'invoices', statuses: 'draft,sent,paid' });
    expect(changes).toContain(`CREATE ${dir}/invoice.states.ts`);
    expect(changes).toContain(`CREATE ${dir}/invoice.transition.ts`);

    const table = read('packages/backend/sales/database-sales/src/tables/invoices.ts');
    expect(table).toMatch(/@api nosave[\s\S]*status: text\('status', \{ enum: \['draft', 'sent', 'paid'\] \}\)\s*\.notNull\(\)\s*\.default\('draft'\)/);
    const contract = read('packages/contracts/src/sales/invoices.ts');
    expect(contract).toContain("export const INVOICE_STATUSES = ['draft', 'sent', 'paid'] as const;");
    expect(contract).toContain('export const invoiceStatusBodySchema = z.strictObject({');
    expect(contract).toContain("status: z.enum(INVOICE_STATUSES, { error: msg('invoices.status.required') }),");
    expect(contract).toMatch(/interface InvoiceDetail[\s\S]*nextStatuses: InvoiceStatus\[\];/);

    const states = read(`${dir}/invoice.states.ts`);
    expect(states).toContain("export const INVOICE_STATE_MACHINE = 'invoice';");
    expect(states).toMatch(/INVOICE_STATES: StatesConfig<InvoiceStatus, number> = \{\s*draft: \{\s*sent: \{\},?\s*\},\s*sent: \{\s*paid: \{\},?\s*\},?\s*\};/);
    expect(read(`${dir}/invoice.transition.ts`)).toContain('export class InvoiceTransition extends StateTransition<InvoiceStatus, number>');

    const module = read(`${dir}/invoices.module.ts`);
    expect(module).toMatch(/FsmModule\.forFeature<InvoiceStatus, number>\(\{\s*name: INVOICE_STATE_MACHINE,\s*transition: InvoiceTransition,\s*states: INVOICE_STATES,?\s*\}\)/);
    expect(module).not.toContain('StatusChangelog');

    const service = read(`${dir}/invoices.service.ts`);
    expect(service).toMatch(/@InjectStateMachine\(INVOICE_STATE_MACHINE\)\s*private readonly stateMachine: StateMachine<InvoiceStatus, number>,/);
    expect(service).toContain('return { ...found, nextStatuses: this.nextStatuses(found.status) };');
    expect(service.match(/await this\.stateMachine\.transition\(id, body\.status, \{\s*tx,\s*user: actor,?\s*\}\);/g)).toHaveLength(2);
    expect(service).toMatch(/async changeInvoiceStatus\(\s*id: number,\s*status: InvoiceStatus,\s*user: SessionUser,?\s*\): Promise<InvoiceDetail> \{/);
    expect(service).toContain("import type { SessionUser } from '@dafne/backend-session';");
    // Saved by the machine only.
    expect(service).not.toMatch(/status: body\.status/);

    const spec = read(`${dir}/invoices.service.spec.ts`);
    expect(spec).toMatch(/\{\s*provide: getStateMachineToken\(INVOICE_STATE_MACHINE\),\s*useValue: stateMachine,?\s*\}/);
    expect(spec).toContain('stateMachine.nextStatuses.mockReturnValue([]);');
    expect(spec).not.toContain('.resolves.toBe(found)');

    const controller = read(`${dir}/invoices.controller.ts`);
    expect(controller).toContain("@Post(':id/status')");
    expect(controller).toMatch(/return this\.invoicesService\.changeInvoiceStatus\(\s*id,\s*body\.status,\s*session\.user,?\s*\);/);
    expect(controller).toContain("@Post('next-statuses')");

    expect(read(`${dir}/index.ts`)).toContain("export * from './invoice.states.js';");
    expect(read('packages/backend/sales/invoices/package.json')).toContain('"@dafne/backend-fsm": "workspace:*"');
    expect(read('packages/backend/sales/invoices/tsconfig.json')).toContain('"../../platform/fsm"');
    expect(read('apps/sales/api/package.json')).toContain('"@dafne/backend-fsm": "workspace:*"');
    expect(read('tsconfig.json')).toContain('./packages/backend/platform/fsm');
  });

  it('is idempotent', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(backendFsmGenerator, { name: 'invoice', statuses: ['draft', 'paid'] });
    const before = ['invoices.service.ts', 'invoices.controller.ts', 'invoices.module.ts', 'invoices.service.spec.ts'].map((f) => read(`${dir}/${f}`));
    const contract = read('packages/contracts/src/sales/invoices.ts');
    expect(await generate(backendFsmGenerator, { name: 'invoice' })).toEqual([]);
    expect(['invoices.service.ts', 'invoices.controller.ts', 'invoices.module.ts', 'invoices.service.spec.ts'].map((f) => read(`${dir}/${f}`))).toEqual(before);
    expect(read('packages/contracts/src/sales/invoices.ts')).toBe(contract);
  });

  it('logs the status changes of a logged resource, before or after its change log', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', changelog: true });
    await generate(backendFsmGenerator, { name: 'invoice', statuses: 'draft,paid', initial: 'draft' });
    const changelog = read(`${dir}/invoice.changelog.ts`);
    expect(changelog).toMatch(/export const InvoiceStatusChangelog =\s*changelogTransitionHook\(INVOICES_RESOURCE\);/);
    expect(changelog).toMatch(/import \{[^}]*changelogTransitionHook[^}]*\} from '@dafne\/backend-changelog';/);
    const module = read(`${dir}/invoices.module.ts`);
    expect(module).toMatch(/imports: \[ChangelogModule\],?\s*post: \[InvoiceStatusChangelog\]/);

    await generate(backendResourceGenerator, { name: 'payment', fields: ['amount:int'] });
    await generate(backendFsmGenerator, { name: 'payment', statuses: 'due,paid' });
    await generate(backendChangelogGenerator, { name: 'payment' });
    const payments = 'packages/backend/sales/payments/src';
    expect(read(`${payments}/payment.changelog.ts`)).toMatch(/fields: \['amount'\]/);
    expect(read(`${payments}/payments.module.ts`)).toContain('post: [PaymentStatusChangelog]');
  });

  it('keeps an existing status column, and refuses a table without one and no statuses', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['status:enum:values=open|closed:default=open:required:api=nosave'] });
    await generate(backendFsmGenerator, { name: 'invoice' });
    expect(read(`${dir}/invoice.states.ts`)).toMatch(/open: \{\s*closed: \{\},?\s*\}/);
    await generate(backendResourceGenerator, { name: 'payment' });
    await expect(generate(backendFsmGenerator, { name: 'payment' })).rejects.toThrow(/no status column.*--statuses/);
    await expect(generate(backendFsmGenerator, { name: 'payment', statuses: 'a,b', initial: 'c' })).rejects.toThrow(/initial status "c"/);
  });

  it('refuses a nullable status column, writing nothing', async () => {
    await generate(backendResourceGenerator, { name: 'ticket', fields: ['status:enum:values=open|closed:default=open:api=nosave'] });
    const tickets = 'packages/backend/sales/tickets/src';
    const service = read(`${tickets}/tickets.service.ts`);
    await expect(generate(backendFsmGenerator, { name: 'ticket' })).rejects.toThrow(/status is nullable.*\.notNull\(\)\.default\('open'\)/);
    await expect(generate(backendFsmGenerator, { name: 'ticket', statuses: 'open,closed' })).rejects.toThrow(/status is nullable/);
    expect(existsSync(join(root, `${tickets}/ticket.states.ts`))).toBe(false);
    expect(read(`${tickets}/tickets.service.ts`)).toBe(service);
  });
});

describe('permissions', () => {
  const AUTH_MIGRATIONS = 'packages/backend/auth/database-auth/migrations';
  const INIT = '20261202150000_init';
  const NOTES = 'packages/backend/sales/notes';
  const migrations = () => readdirSync(join(root, AUTH_MIGRATIONS)).sort();
  const catalog = () => read('packages/contracts/src/auth/permissions.ts');

  it('puts a new resource in the catalog, the labels and @Can, and gives its permissions to all users', async () => {
    const changes = await generate(backendResourceGenerator, { name: 'note' });
    // The catalog keeps its order: the new subject last.
    expect(catalog()).toMatch(/EmailTemplate: \['create', 'update', 'delete'\],\s*Note: \['create', 'update', 'delete'\],?\s*\} as const;/);
    // The labels, sorted, in both languages.
    expect(read('packages/frontend/auth/user-groups/src/messages/en.ts')).toMatch(/Invoice: "Invoices",\s*Note: "Notes",\s*Product: "Products",/);
    expect(read('packages/frontend/auth/user-groups/src/messages/it.ts')).toMatch(/Note: "Notes",\s*Product:/);

    const [init, grant, ...rest] = migrations();
    expect(init).toBe(INIT);
    expect(rest).toEqual([]);
    expect(grant).toMatch(/^\d{14}_permissions-notes$/);
    expect(changes).toContain(`CREATE ${AUTH_MIGRATIONS}/${grant}/migration.sql`);
    const sql = read(`${AUTH_MIGRATIONS}/${grant}/migration.sql`);
    for (const action of ['create', 'update', 'delete']) {
      expect(sql).toContain(`SELECT "id", 'sales', 'Note.${action}' FROM "auth"."user_group" WHERE "all_users"`);
    }
    expect(sql.match(/--> statement-breakpoint/g)).toHaveLength(2);
    // A change of data only: a diff without deltas, chained to the last snapshot (drizzle-kit takes one base).
    const previous = JSON.parse(read(`${AUTH_MIGRATIONS}/${INIT}/snapshot.json`)) as { id: string };
    const snapshot = JSON.parse(read(`${AUTH_MIGRATIONS}/${grant}/snapshot.json`)) as Record<string, unknown>;
    expect(snapshot).toMatchObject({ type: 'diff', prevIds: [previous.id], deltas: [] });
    expect(snapshot).not.toHaveProperty('ddl');

    const controller = read(`${NOTES}/src/notes.controller.ts`);
    expect(controller).toContain("import { Can } from '@dafne/backend-permissions';");
    expect(controller).toMatch(/@Post\(\)\s*@Can\('create', 'Note'\)\s*create\(/);
    expect(controller).toMatch(/@Put\(':id'\)\s*@Can\('update', 'Note'\)\s*update\(/);
    expect(controller).toMatch(/@Delete\(':id'\)\s*@Can\('delete', 'Note'\)\s*@HttpCode/);
    const module = read(`${NOTES}/src/notes.module.ts`);
    expect(module).toContain("import { PermissionsModule } from '@dafne/backend-permissions';");
    expect(module).toMatch(/imports: \[[\s\S]*PermissionsModule,[\s\S]*CrudHooksModule/);
    expect(read(`${NOTES}/package.json`)).toContain('"@dafne/backend-permissions": "workspace:*"');
    expect(read(`${NOTES}/tsconfig.json`)).toContain('"../../auth/permissions"');
    const app = read('apps/sales/api/package.json');
    expect(app).toContain('"@dafne/backend-permissions": "workspace:*"');
    // Its npm dependencies too: rspack loads them from the app.
    expect(app).toContain('"@nestjs/cache-manager": "catalog:"');
  });

  it('adds nothing to the catalog or the grants for a subject that has them', async () => {
    const before = catalog();
    await generate(backendResourceGenerator, { name: 'invoice' });
    expect(catalog()).toBe(before);
    expect(migrations()).toEqual([INIT]);
    expect(read('packages/backend/sales/invoices/src/invoices.controller.ts')).toContain("@Can('create', 'Invoice')");
  });

  it('leaves them out with permissions: false', async () => {
    const before = catalog();
    await generate(backendResourceGenerator, { name: 'note', permissions: false });
    expect(catalog()).toBe(before);
    expect(migrations()).toEqual([INIT]);
    expect(read(`${NOTES}/src/notes.controller.ts`)).not.toContain('Can');
    expect(read(`${NOTES}/src/notes.module.ts`)).not.toContain('PermissionsModule');
    expect(read(`${NOTES}/package.json`)).not.toContain('@dafne/backend-permissions');
    await generate(frontendResourceGenerator, { name: 'note' });
    expect(read('apps/sales/web/app/[locale]/(app)/notes/page.tsx')).not.toContain('<Can');
  });

  it('gives a state machine its changeStatus permission, once', async () => {
    await generate(backendResourceGenerator, { name: 'note' });
    await generate(backendFsmGenerator, { name: 'note', statuses: 'draft,done' });
    expect(catalog()).toContain("Note: ['create', 'update', 'delete', 'changeStatus']");
    expect(read(`${NOTES}/src/notes.controller.ts`)).toMatch(/@Post\(':id\/status'\)\s*@Can\('changeStatus', 'Note'\)\s*@HttpCode/);
    const grants = migrations().slice(1);
    expect(grants).toHaveLength(2);
    expect(read(`${AUTH_MIGRATIONS}/${grants[1]}/migration.sql`)).toContain("'Note.changeStatus'");
    expect(grants[1]! > grants[0]!).toBe(true);

    await generate(backendFsmGenerator, { name: 'note' });
    expect(migrations().slice(1)).toEqual(grants);
    expect(read(`${NOTES}/src/notes.controller.ts`).match(/@Can\('changeStatus'/g)).toHaveLength(1);
  });

  it('leaves a state machine of a resource without permissions to the user', async () => {
    await generate(backendResourceGenerator, { name: 'note', permissions: false });
    await generate(backendFsmGenerator, { name: 'note', statuses: 'draft,done' });
    expect(catalog()).not.toContain('Note:');
    expect(read(`${NOTES}/src/notes.controller.ts`)).not.toContain('@Can');
  });

  it('puts the buttons of the pages in <Can>', async () => {
    await generate(backendResourceGenerator, { name: 'note' });
    await generate(frontendResourceGenerator, { name: 'note' });
    const pages = 'apps/sales/web/app/[locale]/(app)/notes';
    const page = read(`${pages}/page.tsx`);
    expect(page).toContain('import { Can } from "@dafne/frontend-permissions";');
    expect(page).toMatch(/<Can I="create" a="Note">\s*<Button[\s\S]*\{t\("notes\.new"\)\}\s*<\/Button>\s*<\/Can>/);
    const detail = read(`${pages}/note-detail-actions.tsx`);
    expect(detail).toMatch(/<Can I="update" a="Note">\s*<DropdownMenuItem render=\{<Link href=\{`\$\{href\}\/edit`\} \/>\}>/);
    expect(detail).toMatch(/<Can I="delete" a="Note">\s*<DropdownMenuSeparator \/>\s*<DropdownMenuItem\s+variant="destructive"/);
    const table = read(`${pages}/note-table-actions.tsx`);
    expect(table).toContain('<Can I="update" a="Note">');
    expect(table).toContain('<Can I="delete" a="Note">');
  });

  it('in a lib too, which depends on @dafne/frontend-permissions', async () => {
    await generate(backendResourceGenerator, { name: 'note' });
    await generate(frontendResourceGenerator, { name: 'note', lib: 'notes' });
    const lib = 'packages/frontend/sales/notes';
    expect(read(`${lib}/package.json`)).toContain('"@dafne/frontend-permissions": "workspace:*"');
    const detail = read(`${lib}/src/components/note-detail-actions.tsx`);
    expect(detail.match(/<Can I="update" a="Note">/g)).toHaveLength(2);
    expect(detail).toContain('<Can I="delete" a="Note">');
    expect(read('apps/sales/web/app/[locale]/(app)/notes/page.tsx')).toContain('<Can I="create" a="Note">');
  });

  it('shows the buttons to everyone in an app that does not check permissions', async () => {
    const pkg = join(root, 'apps/sales/web/package.json');
    writeFileSync(pkg, read('apps/sales/web/package.json').replace(/\s*"@dafne\/frontend-permissions": "workspace:\*",?/, ''));
    await generate(backendResourceGenerator, { name: 'note' });
    await generate(frontendResourceGenerator, { name: 'note' });
    expect(read('apps/sales/web/app/[locale]/(app)/notes/page.tsx')).not.toContain('<Can');
  });
});

describe('backend-lib', () => {
  it('creates an empty lib, named as given, registered in the app', async () => {
    await generate(backendLibGenerator, { name: 'geo-data' });
    expect(read('packages/backend/sales/geo-data/package.json')).toContain('"name": "@dafne/backend-geo-data"');
    expect(JSON.parse(read('packages/backend/sales/geo-data/package.json')).nx.tags).toEqual(['scope:backend', 'area:sales']);
    expect(read('packages/backend/sales/geo-data/src/geo-data.module.ts')).toContain('export class GeoDataModule {}');
    expect(read('apps/sales/api/src/sales-api.module.ts')).toContain("import { GeoDataModule } from '@dafne/backend-geo-data';");
    expect(read('apps/sales/api/tsconfig.json')).toContain('"../../../packages/backend/sales/geo-data"');
  });
});

describe('backend-area', () => {
  const db = 'packages/backend/service/database-service';

  it('adds the area to the boundaries and creates its schema package', async () => {
    const changes = await generate(backendAreaGenerator, { name: 'service' });
    expect(changes).toEqual(
      expect.arrayContaining([
        'UPDATE tools/boundaries.mjs',
        `CREATE ${db}/package.json`,
        `CREATE ${db}/src/schema.ts`,
        `CREATE ${db}/src/tables/service.ts`,
        'UPDATE tsconfig.json',
      ]),
    );
    expect(read('tools/boundaries.mjs')).toContain('service: ["platform", "auth", "tasks", "notifications", "core"],');
    const { AREA_CONSTRAINTS } = (await import(join(root, 'tools/boundaries.mjs'))) as { AREA_CONSTRAINTS: { sourceTag: string; onlyDependOnLibsWithTags: string[] }[] };
    expect(AREA_CONSTRAINTS.find((c) => c.sourceTag === 'area:service')?.onlyDependOnLibsWithTags).toEqual(['area:service', 'area:platform', 'area:auth', 'area:tasks', 'area:notifications', 'area:core']);
    const pkg = JSON.parse(read(`${db}/package.json`));
    expect(pkg.name).toBe('@dafne/backend-database-service');
    expect(pkg.dafne).toEqual({ schema: 'service' });
    expect(pkg.nx.tags).toEqual(['scope:backend', 'area:service']);
    expect(read(`${db}/src/tables/service.ts`)).toContain("export const serviceSchema = pgSchema('service');");
    expect(read(`${db}/drizzle.config.ts`)).toContain("schemaFilter: ['service']");
    expect(read('tsconfig.json')).toContain(`./${db}`);
  });

  it('then takes resources, whose tables point to core and auth, never the other way', async () => {
    await generate(backendAreaGenerator, { name: 'service' });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    await generate(backendResourceGenerator, { name: 'visit', area: 'service', fields: ['customer:ref:to=customers'] });
    // sales-api's database has the sales tables: a service lib belongs in an app of its own.
    expect(warn.mock.calls.flat().join('\n')).toMatch(/has the sales tables, not the service ones/);
    warn.mockRestore();
    const table = read(`${db}/src/tables/visits.ts`);
    expect(table).toContain("import { serviceSchema } from './service.js';");
    expect(table).toContain("import { customer } from '../core.js';");
    expect(read(`${db}/src/core.ts`)).toContain("export { customer } from '@dafne/backend-database-core';");
    const schema = read(`${db}/src/schema.ts`);
    expect(schema).toContain('...visitTables');
    expect(schema).toMatch(/mergeRelations\([\s\S]*visitRelations/);
    const pkg = JSON.parse(read('packages/backend/service/visits/package.json'));
    expect(pkg.dependencies['@dafne/backend-database-service']).toBe('workspace:*');
    expect(pkg.nx.tags).toEqual(['scope:backend', 'area:service']);
    expect(read('packages/backend/service/visits/src/visits.service.ts')).toContain("from '@dafne/backend-database-service';");
    // Core doesn't use the service area.
    expect(() => addField(diskChanges(root), 'customers', parseFieldSpec('visit:ref:to=visits'))).toThrow(/core only uses platform, auth, tasks, notifications/);
    // Nor does sales.
    await generate(backendResourceGenerator, { name: 'invoice' });
    expect(() => addField(diskChanges(root), 'invoices', parseFieldSpec('visit:ref:to=visits'))).toThrow(/can't point to visit \(service\)/);
  });

  it('without tables: only the boundaries, and its libs have no schema package', async () => {
    const changes = await generate(backendAreaGenerator, { name: 'reporting', tables: false });
    expect(changes).toEqual(['UPDATE tools/boundaries.mjs']);
    await generate(backendLibGenerator, { name: 'exports', area: 'reporting' });
    const pkg = JSON.parse(read('packages/backend/reporting/exports/package.json'));
    expect(Object.keys(pkg.dependencies).filter((dep: string) => dep.startsWith('@dafne/backend-database'))).toEqual([]);
    expect(pkg.nx.tags).toEqual(['scope:backend', 'area:reporting']);
    expect(read('packages/backend/reporting/exports/tsconfig.json')).not.toContain('database');
    await expect(generate(backendResourceGenerator, { name: 'report', area: 'reporting' })).rejects.toThrow(/has no tables/);
  });

  it('refuses an area that exists, or a name of more than one word', async () => {
    await expect(generate(backendAreaGenerator, { name: 'sales' })).rejects.toThrow(/exists already/);
    await expect(generate(backendAreaGenerator, { name: 'field-service' })).rejects.toThrow(/one lowercase word/);
  });
});

describe('backend-app', () => {
  it('creates a Nest app, formatted with its own Prettier config', async () => {
    await generate(backendAppGenerator, { name: 'worker', port: 3002 });
    expect(read('apps/worker/package.json')).toContain('"name": "@dafne/worker"');
    expect(JSON.parse(read('apps/worker/package.json')).nx.tags).toEqual(['scope:backend']);
    expect(JSON.parse(read('apps/worker/package.json')).dafne.dev).toEqual({ host: 'worker', port: 3002 });
    expect(read('apps/worker/.prettierrc')).toContain('singleQuote');
    const main = read('apps/worker/src/main.ts');
    expect(main).toContain("import { WorkerModule } from './worker.module.js';");
    expect(main).toContain('process.env.PORT ?? 3002');
    // Migrations on start: the build carries them, the app depends on the migrator.
    expect(main).toContain("migrations: join(import.meta.dirname, 'migrations'),");
    expect(read('apps/worker/rspack.config.js')).toContain('migrationCopyPatterns(import.meta.dirname)');
    expect(read('apps/worker/package.json')).toContain('"@dafne/backend-migrator": "workspace:*"');
    for (const tsconfig of ['tsconfig.json', 'tsconfig.build.json']) {
      expect(read(`apps/worker/${tsconfig}`)).toContain('"../../packages/backend/platform/migrator"');
    }
    // pino and OpenTelemetry, like apps/sales/api.
    expect(main).toContain('useAppLogger(app);');
    expect(read('apps/worker/src/worker.module.ts')).toContain("LoggerModule.forRoot({ app: 'worker' })");
    expect(read('apps/worker/src/telemetry.ts')).toContain("startTelemetry({ serviceName: 'worker' });");
    expect(read('apps/worker/rspack.config.js')).toContain("telemetry: './src/telemetry.ts'");
    expect(JSON.parse(read('apps/worker/package.json')).scripts['start:prod']).toBe(
      'node --import ./dist/telemetry.js dist/main',
    );
    expect(read('apps/worker/tsconfig.json')).toContain('../../packages/backend/platform/telemetry');
    expect(read('apps/worker/src/worker.controller.ts')).toContain('export class WorkerController');
    expect(read('tsconfig.json')).toContain('./apps/worker');
  });

  it('takes the first 3xxx port no app or compose service claims', async () => {
    // Claimed: auth by its package.json, sales-api by its .env, the next one by compose.yaml.
    mkdirSync(join(root, 'apps/auth/api'), { recursive: true });
    writeFileSync(join(root, 'apps/auth/api/package.json'), JSON.stringify({ name: '@dafne/auth-api', dafne: { dev: { host: 'auth-api', port: 3000 } } }));
    writeFileSync(join(root, 'apps/sales/api/.env'), 'PORT=3001\n');
    writeFileSync(join(root, 'compose.yaml'), 'services:\n  x:\n    ports:\n      - "127.0.0.1:${DAFNE_X_PORT:-3002}:80"\n');
    await generate(backendAppGenerator, { name: 'worker', area: 'sales' });
    expect(JSON.parse(read('apps/worker/package.json')).dafne.dev.port).toBe(3003);
    expect(read('apps/worker/.env.example')).toContain('PORT=3003');
    // The app just made claims its port too.
    await generate(backendAppGenerator, { name: 'reports', area: 'sales' });
    expect(JSON.parse(read('apps/reports/package.json')).dafne.dev.port).toBe(3004);
  });

  it('starts with the database of its area, sign-in and permissions', async () => {
    await generate(backendAppGenerator, { name: 'reports', area: 'sales' });
    const module = read('apps/reports/src/reports.module.ts');
    expect(module).toContain("import { relations } from '@dafne/backend-database-sales';");
    expect(module).toContain('DatabaseModule.forRoot({ relations }),');
    expect(module).toContain("SessionModule.forRoot({ app: 'sales' }),");
    expect(module).toContain('    PermissionsModule,\n');
    expect(module).toContain('CacheModule.registerAsync({');
    expect(module).toContain('useClass: LocaleInterceptor');
    expect(module).toContain('useClass: CurrentUserInterceptor');
    // The health check stays open under the global SessionGuard.
    expect(read('apps/reports/src/reports.controller.ts')).toContain('@AllowAnonymous()');
    const deps = JSON.parse(read('apps/reports/package.json')).dependencies;
    for (const pkg of [
      '@dafne/backend-database',
      '@dafne/backend-database-sales',
      '@dafne/backend-session',
      '@dafne/backend-permissions',
    ]) {
      expect(deps[pkg]).toBe('workspace:*');
    }
    // npm packages of the libs, down through their workspace dependencies.
    expect(deps['@casl/ability']).toBe('catalog:');
    expect(deps['@nestjs/cache-manager']).toBe('catalog:');
    expect(deps['@keyv/redis']).toBeDefined();
    for (const tsconfig of ['tsconfig.json', 'tsconfig.build.json']) {
      for (const lib of ['platform/database', 'sales/database-sales', 'auth/session', 'auth/permissions']) {
        expect(read(`apps/reports/${tsconfig}`)).toContain(`../../packages/backend/${lib}`);
      }
    }
    expect(read('apps/reports/.env.example')).toContain('AUTH_URL=');
    expect(JSON.parse(read('apps/reports/package.json')).nx.targets.build.inputs).toContain(
      '{workspaceRoot}/packages/backend/*/*/migrations/*/migration.sql',
    );
    // An existing area: no new rule, no new schema package.
    expect(existsSync(join(root, 'packages/backend/reports'))).toBe(false);
  });

  it('creates its area when missing, named after the app by default', async () => {
    await generate(backendAppGenerator, { name: 'billing-api' });
    expect(read('tools/boundaries.mjs')).toMatch(/billing: \[/);
    expect(existsSync(join(root, 'packages/backend/billing/database-billing/src/schema.ts'))).toBe(true);
    const module = read('apps/billing/api/src/billing-api.module.ts');
    expect(module).toContain("import { relations } from '@dafne/backend-database-billing';");
    expect(module).toContain("SessionModule.forRoot({ app: 'billing' }),");
    expect(read('apps/billing/api/package.json')).toContain('"@dafne/backend-database-billing": "workspace:*"');
    // In its area's folder (apps/billing/api): one level deeper than apps/worker.
    expect(read('apps/billing/api/tsconfig.json')).toContain('"extends": "../../../tsconfig.base.json"');
    expect(read('apps/billing/api/tsconfig.json')).toContain('"../../../packages/backend/billing/database-billing"');
    expect(read('apps/billing/api/tsconfig.json')).not.toContain('"../../packages/');
  });

  it('refuses an area without tables, or not a word', async () => {
    await expect(generate(backendAppGenerator, { name: 'jobs', area: 'platform' })).rejects.toThrow(/no schema package/);
    await expect(generate(backendAppGenerator, { name: 'jobs', area: 'Field-Service' })).rejects.toThrow(/one lowercase word/);
  });

  it('takes libs, with their npm dependencies, keeping its database', async () => {
    await generate(backendAppGenerator, { name: 'worker', area: 'sales' });
    await generate(backendLibGenerator, { name: 'jobs', app: 'worker' });
    const module = read('apps/worker/src/worker.module.ts');
    expect(module).toContain('    JobsModule,\n');
    expect(module.match(/DatabaseModule\.forRoot/g)).toHaveLength(1);
    const pkg = read('apps/worker/package.json');
    expect(pkg).toContain('"@dafne/backend-jobs": "workspace:*"');
    expect(pkg).toContain('"drizzle-orm"');
    expect(read('apps/worker/tsconfig.json')).toContain('../../packages/backend/sales/jobs');
  });

  it('warns about a lib of another area than its database', async () => {
    await generate(backendAppGenerator, { name: 'worker' });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    await generate(backendLibGenerator, { name: 'jobs', app: 'worker' });
    expect(warn.mock.calls.flat().join('\n')).toMatch(/has the worker tables, not the sales ones/);
    warn.mockRestore();
  });
});

describe('apps a lib can go into', () => {
  it('lists the backend apps by root module, the frontend ones by next.config.ts', async () => {
    await generate(backendAppGenerator, { name: 'reports', area: 'sales' });
    const changes = diskChanges(root);
    expect(backendApps(changes)).toEqual(['reports', 'sales-api']);
    expect(frontendApps(changes)).toEqual(['sales-web']);
  });

  it('lists the schema packages db generate asks among', () => {
    const changes = diskChanges(root);
    expect(schemaPackages(changes).map(({ name, schema }) => `${name} ${schema}`)).toContain('@dafne/backend-database-sales sales');
    expect(schemaPackages(changes).every(({ dir }) => dir.startsWith('packages/backend/'))).toBe(true);
  });
});

describe('contract', () => {
  it('creates the contract and its spec, exported from the index', async () => {
    await generate(contractGenerator, { name: 'reports' });
    expect(read('packages/contracts/src/sales/reports.ts')).toContain('export const reportBodySchema');
    expect(read('packages/contracts/src/sales/reports.spec.ts')).toContain('reportBodySchema');
    expect(read('packages/contracts/src/sales/index.ts')).toBe("export * from './reports.ts';\n");
    expect(read('packages/contracts/src/index.ts')).toContain("export * from './sales/index.ts';");
    expect(read('packages/contracts/src/sales/reports.ts')).toContain("from '../common.ts'");
  });

  it('goes into the area given, next to its contracts', async () => {
    await generate(contractGenerator, { name: 'brands', area: 'core' });
    expect(existsSync(join(root, 'packages/contracts/src/core/brands.ts'))).toBe(true);
    expect(read('packages/contracts/src/core/index.ts')).toMatch(/customers\.ts';\nexport \* from '\.\/brands\.ts';\n$/);
    expect(read('packages/contracts/src/index.ts').match(/core\/index\.ts/g)).toHaveLength(1);
  });

  it('refuses another area for a contract that exists', async () => {
    await expect(generate(contractGenerator, { name: 'customers', area: 'sales' })).rejects.toThrow('in core already');
  });
});

describe('frontend-lib on an existing lib', () => {
  /** A lib in packages/frontend/auth with a catalog at the package's root and one under `./admin`. */
  const writeLib = (lib: string, deps: Record<string, string>, catalogs: { dir: string; prefix: string; type: string }[], exports: Record<string, string>) => {
    const dir = join(root, 'packages/frontend/auth', lib);
    mkdirSync(join(dir, 'src'), { recursive: true });
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: `@dafne/frontend-${lib}`, exports, dependencies: deps, nx: { tags: ['scope:frontend', 'area:auth'] } }, null, 2),
    );
    for (const { dir: sub, prefix, type } of catalogs) {
      mkdirSync(join(dir, 'src', sub, 'messages'), { recursive: true });
      writeFileSync(
        join(dir, 'src', sub, 'messages/index.ts'),
        `export type { ${type} } from "./en.ts";\nexport const ${prefix}_MESSAGES = { en, it };\n`,
      );
    }
  };

  it('wires it into the app, with its texts and the frontend libs it uses, without touching it', async () => {
    await generate(frontendAppGenerator, { name: 'billing-web', port: 4100 });
    writeLib('users', {}, [{ dir: '', prefix: 'USERS', type: 'UsersMessages' }], { '.': './src/index.ts' });
    writeLib(
      'user-groups',
      { '@dafne/frontend-users': 'workspace:*', zod: 'catalog:' },
      [
        { dir: '', prefix: 'USER_GROUPS', type: 'UserGroupsMessages' },
        { dir: 'admin', prefix: 'GROUP_ADMIN', type: 'GroupAdminMessages' },
      ],
      { '.': './src/index.ts', './admin': './src/admin/index.ts' },
    );
    const changes = await generate(frontendLibGenerator, { name: 'user-groups', app: 'billing-web' });
    expect(changes.filter((change) => change.includes('packages/frontend/'))).toEqual([]);
    const pkg = read('apps/billing/web/package.json');
    expect(pkg).toContain('"@dafne/frontend-user-groups": "workspace:*"');
    expect(pkg).toContain('"@dafne/frontend-users": "workspace:*"');
    expect(read('apps/billing/web/next.config.ts')).toMatch(/"@dafne\/frontend-user-groups",\s*"@dafne\/frontend-users"/);
    expect(parse(read('apps/billing/web/tsconfig.json')).nx.sync.ignoredDependencies).toEqual(
      expect.arrayContaining(['@dafne/frontend-user-groups', '@dafne/frontend-users']),
    );
    const request = read('apps/billing/web/i18n/request.ts');
    expect(request).toContain('import { USER_GROUPS_MESSAGES } from "@dafne/frontend-user-groups";');
    expect(request).toContain('import { GROUP_ADMIN_MESSAGES } from "@dafne/frontend-user-groups/admin";');
    expect(request).toMatch(/userGroups: USER_GROUPS_MESSAGES\[\w+\]/);
    expect(request).toMatch(/groupAdmin: GROUP_ADMIN_MESSAGES\[\w+\]/);
    expect(request).toMatch(/users: USERS_MESSAGES\[\w+\]/);
    const types = read('apps/billing/web/i18n/global.d.ts');
    expect(types).toMatch(/userGroups: UserGroupsMessages;/);
    expect(types).toMatch(/groupAdmin: GroupAdminMessages;/);
    expect(read('tsconfig.json')).toContain('./packages/frontend/auth/user-groups');
    // Idempotent.
    expect(await generate(frontendLibGenerator, { name: 'user-groups', app: 'billing-web' })).toEqual([]);
  });

  it("writes the app's table config its pages import and lack", async () => {
    await generate(frontendAppGenerator, { name: 'billing-web', port: 4100 });
    writeLib('user-groups', {}, [], { '.': './src/index.ts' });
    writeFileSync(join(root, 'packages/frontend/auth/user-groups/src/user-groups-table.ts'), 'export function defineUserGroupsTable({ path }) {}\n');
    const pages = join(root, 'apps/billing/web/app/[locale]/(app)/(admin)/admin/user-groups');
    mkdirSync(join(pages, '[id]'), { recursive: true });
    writeFileSync(join(pages, 'page.tsx'), 'import { userGroupsHiddenFields, userGroupsTable } from "@/lib/user-groups";\n');
    writeFileSync(join(pages, '[id]/page.tsx'), 'import { userGroupsTable } from "@/lib/user-groups";\n');
    const changes = await generate(frontendLibGenerator, { name: 'user-groups', app: 'billing-web' });
    expect(changes).toContain('CREATE apps/billing/web/lib/user-groups.ts');
    const config = read('apps/billing/web/lib/user-groups.ts');
    expect(config).toContain('import { defineUserGroupsTable } from "@dafne/frontend-user-groups";');
    expect(config).toContain('export const userGroupsHiddenFields = hiddenFields<UserGroupDetail>([]);');
    expect(config).toMatch(/export const userGroupsTable = defineUserGroupsTable\(\{\s*path: "\/admin\/user-groups",\s*hidden: userGroupsHiddenFields,\s*\}\);/);
    // There already: left alone.
    expect(await generate(frontendLibGenerator, { name: 'user-groups', app: 'billing-web' })).toEqual([]);
  });

  it('still refuses another area for it', async () => {
    writeLib('users', {}, [], { '.': './src/index.ts' });
    await expect(generate(frontendLibGenerator, { name: 'users', area: 'core' })).rejects.toThrow("can't be in another area too");
  });
});

describe('frontend-lib', () => {
  it('creates an empty lib, named as given, registered in the frontend', async () => {
    await generate(frontendLibGenerator, { name: 'charts' });
    expect(read('packages/frontend/sales/charts/package.json')).toContain('"name": "@dafne/frontend-charts"');
    expect(JSON.parse(read('packages/frontend/sales/charts/package.json')).nx.tags).toEqual(['scope:frontend', 'area:sales']);
    expect(read('packages/frontend/sales/charts/eslint.config.mjs')).toContain('"../../eslint.config.mjs"');
    expect(read('packages/frontend/sales/charts/tsconfig.json')).toContain('"../../../../tsconfig.base.json"');
    expect(read('packages/frontend/sales/charts/src/index.ts')).toContain('export {};');
    // Its forms' hook, empty: the lib adds its own fields to it.
    expect(read('packages/frontend/sales/charts/src/form-hook.ts')).toContain('export const useAppForm = createAppFormHook({});');
    const chartsPkg = JSON.parse(read('packages/frontend/sales/charts/package.json'));
    expect(chartsPkg.exports['./form-hook']).toBe('./src/form-hook.ts');
    expect(chartsPkg.dependencies['@dafne/frontend-forms']).toBe('workspace:*');
    expect(read('apps/sales/web/package.json')).toContain('"@dafne/frontend-charts": "workspace:*"');
    expect(read('apps/sales/web/next.config.ts')).toMatch(
      /transpilePackages: \[\s*"@dafne\/contracts",\s*"@dafne\/frontend-auth",\s*"@dafne\/frontend-charts",?\s*\]/,
    );
    expect(parse(read('apps/sales/web/tsconfig.json')).nx.sync.ignoredDependencies).toEqual([
      '@dafne/contracts',
      '@dafne/frontend-auth',
      '@dafne/frontend-charts',
    ]);
    expect(read('tsconfig.json')).toContain('./packages/frontend/sales/charts');
  });

  it('puts the lib in the area asked, and refuses an unknown one', async () => {
    await generate(frontendLibGenerator, { name: 'charts', area: 'core' });
    expect(JSON.parse(read('packages/frontend/core/charts/package.json')).nx.tags).toEqual(['scope:frontend', 'area:core']);
    expect(read('tsconfig.json')).toContain('./packages/frontend/core/charts');
    await expect(generate(frontendLibGenerator, { name: 'maps', area: 'nowhere' })).rejects.toThrow('Unknown area "nowhere"');
  });

  it('refuses a name another area has already', async () => {
    await generate(frontendLibGenerator, { name: 'charts', area: 'core' });
    await expect(generate(frontendLibGenerator, { name: 'charts', area: 'sales' })).rejects.toThrow(
      'packages/frontend/core/charts exists already',
    );
  });

  it('wires a lib only once', async () => {
    await generate(frontendLibGenerator, { name: 'charts' });
    await generate(frontendLibGenerator, { name: 'charts', force: true });
    expect(read('apps/sales/web/next.config.ts').match(/@dafne\/frontend-charts/g)).toHaveLength(1);
    expect(read('apps/sales/web/tsconfig.json').match(/@dafne\/frontend-charts/g)).toHaveLength(1);
  });
});

const PAGES = 'apps/sales/web/app/[locale]/(app)/invoices';

describe('frontend-resource', () => {
  it('generates the pages, the data module and the sidebar link, with their messages', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    const changes = await generate(frontendResourceGenerator, { name: 'invoice', icon: 'ReceiptIcon' });
    expect(changes).toEqual(
      expect.arrayContaining([
        'CREATE apps/sales/web/lib/invoices.ts',
        'CREATE apps/sales/web/lib/invoices-table.ts',
        `CREATE ${PAGES}/actions.ts`,
        `CREATE ${PAGES}/schema.ts`,
        `CREATE ${PAGES}/invoice-dialogs.tsx`,
        `CREATE ${PAGES}/page.tsx`,
        `CREATE ${PAGES}/invoices-table.tsx`,
        `CREATE ${PAGES}/invoice-detail.tsx`,
        `CREATE ${PAGES}/[id]/page.tsx`,
        `CREATE ${PAGES}/[id]/load-invoice.ts`,
        `CREATE ${PAGES}/invoice-form.tsx`,
        `CREATE ${PAGES}/new/page.tsx`,
        `CREATE ${PAGES}/[id]/edit/page.tsx`,
        'UPDATE apps/sales/web/lib/navigation.ts',
        'UPDATE apps/sales/web/messages/en.json',
        'UPDATE apps/sales/web/messages/it.json',
      ]),
    );
    expect(read(`${PAGES}/invoices-table.tsx`)).toContain('ReceiptIcon');
    expect(read('apps/sales/web/lib/navigation.ts')).toContain('{ label: "invoices", url: "/invoices", icon: ReceiptIcon }');
    const en = JSON.parse(read('apps/sales/web/messages/en.json'));
    expect(en.invoices.title).toBe('Invoices');
    expect(en.nav.invoices).toBe('Invoices');
    // No field names the record: the pages show its id.
    expect(read(`${PAGES}/[id]/page.tsx`)).toContain('label={`${t("invoices.singular")} ${invoice.id}`}');
    expect(read(`${PAGES}/invoices-table.tsx`)).toContain('col.accessor("id"');
    expect(en.invoices.fields.name).toBeUndefined();
  });

  it('syncs the pages with the fields of the contract', async () => {
    await generate(backendResourceGenerator, {
      name: 'invoice',
      fields: ['number:string:length=20:required', 'status:enum:values=draft|sent|paid:default=draft'],
    });
    await generate(frontendResourceGenerator, { name: 'invoice' });
    expect(read(`${PAGES}/schema.ts`)).toMatch(/number: /);
    expect(read(`${PAGES}/invoice-form.tsx`)).toContain('name="number"');
    expect(read(`${PAGES}/invoice-form.tsx`)).toContain('name="status"');
    expect(read(`${PAGES}/invoices-table.tsx`)).toContain('col.accessor("status"');
    // The status's labels are the form's, in schema.ts: the table config and the columns import them.
    const schema = read(`${PAGES}/schema.ts`);
    expect(schema.match(/export const STATUS_OPTIONS = \[/g)).toHaveLength(1);
    const table = read('apps/sales/web/lib/invoices-table.ts');
    expect(table).not.toContain('INVOICE_STATUS_OPTIONS');
    expect(table).toContain('import { STATUS_OPTIONS } from "@/app/[locale]/(app)/invoices/schema";');
    expect(table).toContain('options: STATUS_OPTIONS');
    expect(read(`${PAGES}/invoices-table.tsx`)).toMatch(/import \{[^}]*STATUS_OPTIONS[^}]*\} from "\.\/schema"/);
    expect(JSON.parse(read('apps/sales/web/messages/en.json')).invoices.fields.number).toBe('Number');
  });

  it('refuses a resource whose pages exist', async () => {
    await generate(frontendResourceGenerator, { name: 'invoice' });
    await expect(generate(frontendResourceGenerator, { name: 'invoice' })).rejects.toThrow('already exists');
  });

  it('warns when the resource has no contract', async () => {
    const tree = diskTree(root);
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    await frontendResourceGenerator(tree, { name: 'invoice' });
    expect(warn.mock.calls.flat().join('\n')).toContain("packages/contracts/src/sales/invoices.ts doesn't exist");
    warn.mockRestore();
  });
});

describe('frontend-resource and the users lib', () => {
  /** @dafne/frontend-users, as in the workspace (the fixture has no such lib). */
  const addUsersLib = () => {
    mkdirSync(join(root, 'packages/frontend/auth/users'), { recursive: true });
    writeFileSync(join(root, 'packages/frontend/auth/users/package.json'), '{ "name": "@dafne/frontend-users" }\n');
  };

  it('shows created/updated by with UserHoverCard, and wires @dafne/frontend-users', async () => {
    addUsersLib();
    await generate(backendResourceGenerator, { name: 'invoice' });
    expect(read('packages/contracts/src/sales/invoices.ts')).toContain('createdBy: UserInfo | null;');
    expect(read('packages/contracts/src/sales/invoices.ts')).not.toContain('InvoiceUser');
    await generate(frontendResourceGenerator, { name: 'invoice' });
    const detail = read(`${PAGES}/invoice-detail.tsx`);
    expect(detail).toContain('import { UserHoverCard } from "@dafne/frontend-users/components/user-text";');
    expect(detail).toContain('<UserHoverCard user={invoice.createdBy} />');
    expect(detail).toContain('<UserHoverCard user={invoice.updatedBy} />');
    expect(read('apps/sales/web/package.json')).toContain('"@dafne/frontend-users": "workspace:*"');
    expect(read('apps/sales/web/next.config.ts')).toContain('"@dafne/frontend-users"');
    expect(read('apps/sales/web/i18n/request.ts')).toMatch(/users: USERS_MESSAGES\[\w+\]/);
    expect(read('apps/sales/web/i18n/global.d.ts')).toContain('users: UsersMessages;');
  });

  it('in a lib too, which depends on @dafne/frontend-users', async () => {
    addUsersLib();
    await generate(backendResourceGenerator, { name: 'note' });
    await generate(frontendResourceGenerator, { name: 'note', lib: 'notes' });
    expect(read('packages/frontend/sales/notes/package.json')).toContain('"@dafne/frontend-users": "workspace:*"');
    expect(read('packages/frontend/sales/notes/src/components/note-detail.tsx')).toContain('<UserHoverCard user={note.createdBy} />');
  });

  it('warns when the workspace has no users lib', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    await generate(frontendResourceGenerator, { name: 'invoice' });
    expect(warn.mock.calls.flat().join('\n')).toContain('@dafne/frontend-users not found');
    warn.mockRestore();
  });
});

describe('frontend-resource with a change log', () => {
  const FIELDS = ['number:string:length=20:required', 'notes:text'];
  /** @dafne/frontend-changelog, as in the workspace (the fixture has no frontend libs). */
  const addChangelogLib = () => {
    mkdirSync(join(root, 'packages/frontend/platform/changelog'), { recursive: true });
    writeFileSync(join(root, 'packages/frontend/platform/changelog/package.json'), '{ "name": "@dafne/frontend-changelog" }\n');
  };

  it('adds the history to the detail page of a logged resource', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS, changelog: true });
    const changes = await generate(frontendResourceGenerator, { name: 'invoice' });
    expect(changes).toContain(`CREATE ${PAGES}/invoice-changelog.tsx`);
    expect(read('apps/sales/web/lib/invoices.ts')).toContain('export async function listInvoiceChanges(');
    expect(read('apps/sales/web/lib/invoices.ts')).toContain('/invoices/${encodeURIComponent(id)}/changes?${query}');
    expect(read(`${PAGES}/actions.ts`)).toContain('export async function getInvoiceChanges(');
    const sheet = read(`${PAGES}/invoice-changelog.tsx`);
    expect(sheet).toContain('export function InvoiceChangelogSheet(');
    expect(sheet).toContain('number: { label: t("invoices.fields.number") },');
    expect(sheet).toContain('notes: { label: t("invoices.fields.notes") },');
    expect(sheet).toContain('load={(query) => getInvoiceChanges(invoiceId, query)}');
    const actions = read(`${PAGES}/invoice-detail-actions.tsx`);
    expect(actions).toContain('{t("changelog.open")}');
    expect(actions).toContain('<InvoiceChangelogSheet');
    expect(actions).toContain('import { InvoiceChangelogSheet } from "./invoice-changelog";');
    // The lib, wired into the app with its texts.
    expect(read('apps/sales/web/package.json')).toContain('"@dafne/frontend-changelog": "workspace:*"');
    expect(read('apps/sales/web/next.config.ts')).toContain('"@dafne/frontend-changelog"');
    expect(read('apps/sales/web/i18n/request.ts')).toMatch(/changelog: CHANGELOG_MESSAGES\[\w+\]/);
    expect(read('apps/sales/web/i18n/global.d.ts')).toContain('changelog: ChangelogMessages;');
    expect(JSON.parse(read('apps/sales/web/messages/en.json')).invoices.fields.notes).toBe('Notes');
  });

  it('puts the history in the lib of a resource there, depending on the changelog lib', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS, changelog: true });
    await generate(frontendResourceGenerator, { name: 'invoice', lib: 'invoices' });
    expect(read('packages/frontend/sales/invoices/src/server.ts')).toContain('listInvoiceChanges');
    expect(read('packages/frontend/sales/invoices/src/actions.ts')).toContain('import { listInvoiceChanges } from "./server.ts";');
    expect(read('packages/frontend/sales/invoices/src/components/invoice-changelog.tsx')).toContain('from "../actions.ts"');
    expect(read('packages/frontend/sales/invoices/src/components/invoice-detail-actions.tsx')).toContain(
      'import { InvoiceChangelogSheet } from "./invoice-changelog.tsx";',
    );
    expect(JSON.parse(read('packages/frontend/sales/invoices/package.json')).dependencies['@dafne/frontend-changelog']).toBe('workspace:*');
    expect(read('packages/frontend/sales/invoices/src/messages/en.ts')).toMatch(/notes: "Notes"/);
  });

  it('adds no history when the resource keeps no change log, or the workspace has no changelog lib', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    let changes = await generate(frontendResourceGenerator, { name: 'invoice' });
    expect(changes).not.toContain(`CREATE ${PAGES}/invoice-changelog.tsx`);
    expect(read(`${PAGES}/invoice-detail-actions.tsx`)).not.toContain('History');
    expect(read(`${PAGES}/actions.ts`)).not.toContain('Changes');
    expect(read('apps/sales/web/package.json')).not.toContain('frontend-changelog');

    rmSync(join(root, 'packages/frontend/platform/changelog'), { recursive: true });
    await generate(backendChangelogGenerator, { name: 'invoice' });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    changes = await generate(frontendResourceGenerator, { name: 'invoice', force: true });
    expect(warn.mock.calls.flat().join('\n')).toContain('packages/frontend/platform/changelog not found');
    warn.mockRestore();
    expect(changes).not.toContain(`CREATE ${PAGES}/invoice-changelog.tsx`);
    expect(read(`${PAGES}/invoice-detail-actions.tsx`)).not.toContain('ChangelogSheet');
    expect(read('apps/sales/web/lib/invoices.ts')).not.toContain('frontend-changelog');
    expect(read(`${PAGES}/actions.ts`)).not.toContain('Changes');
  });

  it('adds the history to existing pages when backend-changelog turns the change log on', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    await generate(frontendResourceGenerator, { name: 'invoice' });
    const changes = await generate(backendChangelogGenerator, { name: 'invoice' });
    expect(changes).toContain(`CREATE ${PAGES}/invoice-changelog.tsx`);
    expect(read(`${PAGES}/invoice-changelog.tsx`)).toContain('number: { label: t("invoices.fields.number") },');
    expect(read('apps/sales/web/lib/invoices.ts')).toContain('import type { ChangesPage } from "@dafne/frontend-changelog";');
    expect(read('apps/sales/web/lib/invoices.ts')).toContain('export async function listInvoiceChanges(');
    const actions = read(`${PAGES}/actions.ts`);
    expect(actions).toContain('export async function getInvoiceChanges(');
    expect(actions).toMatch(/import \{[^}]*listInvoiceChanges[^}]*\} from "@\/lib\/invoices";/);
    const menu = read(`${PAGES}/invoice-detail-actions.tsx`);
    expect(menu).toMatch(/import \{[^}]*HistoryIcon[^}]*\} from "lucide-react";/);
    expect(menu).toContain('import { InvoiceChangelogSheet } from "./invoice-changelog";');
    expect(menu).toContain('const [history, setHistory] = useState(false);');
    // After the <Can> around Edit: the history needs no permission.
    expect(menu).toMatch(/\{t\("common\.edit"\)\}\s*<\/DropdownMenuItem>\s*<\/Can>\s*<DropdownMenuItem onClick=\{\(\) => setHistory\(true\)\}>\s*<HistoryIcon \/>\s*\{t\("changelog\.open"\)\}/);
    expect(menu).toMatch(/<\/DropdownMenu>\s*<InvoiceChangelogSheet\s+invoiceId=\{invoice\.id\}\s+open=\{history\}\s+onOpenChange=\{setHistory\}\s*\/>/);
    expect(read('apps/sales/web/i18n/request.ts')).toMatch(/changelog: CHANGELOG_MESSAGES\[\w+\]/);
    // Once.
    const again = await generate(backendChangelogGenerator, { name: 'invoice' });
    expect(again.filter((change) => change.includes('apps/sales/web'))).toEqual([]);
  });

  it('adds it to the pages of a resource in a lib too', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    await generate(frontendResourceGenerator, { name: 'invoice', lib: 'invoices' });
    await generate(backendChangelogGenerator, { name: 'invoice' });
    const src = 'packages/frontend/sales/invoices/src';
    expect(read(`${src}/server.ts`)).toContain('export async function listInvoiceChanges(');
    expect(read(`${src}/actions.ts`)).toMatch(/import \{[^}]*listInvoiceChanges[^}]*\} from "\.\/server\.ts";/);
    expect(read(`${src}/components/invoice-detail-actions.tsx`)).toContain('import { InvoiceChangelogSheet } from "./invoice-changelog.tsx";');
    expect(read(`${src}/components/invoice-changelog.tsx`)).toContain('from "../actions.ts"');
    expect(JSON.parse(read('packages/frontend/sales/invoices/package.json')).dependencies['@dafne/frontend-changelog']).toBe('workspace:*');
  });

  it('sync frontend-resource adds the history the pages lack, and the fields newly logged', async () => {
    addChangelogLib();
    rmSync(join(root, 'packages/frontend/platform/changelog'), { recursive: true });
    await generate(backendResourceGenerator, { name: 'invoice', changelog: true });
    await generate(frontendResourceGenerator, { name: 'invoice' }); // no changelog lib yet: no history
    expect(read(`${PAGES}/invoice-detail-actions.tsx`)).not.toContain('History');
    addChangelogLib();
    await generate(frontendResourceSyncGenerator, { name: 'invoice' });
    // Nothing logged yet: no field, no `t`.
    expect(read(`${PAGES}/invoice-changelog.tsx`)).toContain('const fields: Record<string, ChangeFieldConfig> = {};');
    expect(read(`${PAGES}/invoice-detail-actions.tsx`)).toContain('<InvoiceChangelogSheet');

    // The log keeps more fields: the sheet names them, translated.
    const options = 'packages/backend/sales/invoices/src/invoice.changelog.ts';
    writeFileSync(join(root, options), read(options).replace('fields: []', "fields: ['number', 'notes']"));
    await generate(frontendResourceSyncGenerator, { name: 'invoice' });
    const sheet = read(`${PAGES}/invoice-changelog.tsx`);
    expect(sheet).toMatch(/import \{ useTranslations \} from "next-intl";/);
    expect(sheet).toMatch(/const t = useTranslations\(\);\s*const fields: Record<string, ChangeFieldConfig> = \{\s*number: \{ label: t\("invoices\.fields\.number"\) \},\s*notes: \{ label: t\("invoices\.fields\.notes"\) \},\s*\};/);
    expect(JSON.parse(read('apps/sales/web/messages/en.json')).invoices.fields.notes).toBe('Notes');
    // Once.
    const again = await generate(frontendResourceSyncGenerator, { name: 'invoice' });
    expect(again).not.toContain(`UPDATE ${PAGES}/invoice-changelog.tsx`);
  });

  it('reads the History label with a translator of its own when `t` has a namespace', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    await generate(frontendResourceGenerator, { name: 'invoice' });
    const path = `${PAGES}/invoice-detail-actions.tsx`;
    writeFileSync(
      join(root, path),
      read(path).replace('const t = useTranslations();', 'const t = useTranslations("common");').replace('t("common.edit")', 't("edit")'),
    );
    await generate(backendChangelogGenerator, { name: 'invoice' });
    const menu = read(path);
    expect(menu).toMatch(/const t = useTranslations\("common"\);\s*const tChangelog = useTranslations\("changelog"\);/);
    expect(menu).toContain('{tChangelog("open")}');
    expect(menu).not.toContain('t("changelog.open")');
  });

  it('warns when the detail actions are not as generated', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    await generate(frontendResourceGenerator, { name: 'invoice' });
    writeFileSync(join(root, `${PAGES}/invoice-detail-actions.tsx`), 'export function InvoiceDetailActions() {\n  return null;\n}\n');
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    await generate(backendChangelogGenerator, { name: 'invoice' });
    expect(warn.mock.calls.flat().join('\n')).toContain('open InvoiceChangelogSheet (./invoice-changelog) from the menu by hand');
    warn.mockRestore();
    expect(read(`${PAGES}/invoice-detail-actions.tsx`)).not.toContain('History');
  });

  it('gives the data and actions parts the change log too, wired on their own', async () => {
    addChangelogLib();
    await generate(backendResourceGenerator, { name: 'invoice', changelog: true });
    await generate(frontendDataGenerator, { name: 'invoice' });
    expect(read('apps/sales/web/lib/invoices.ts')).toContain('import type { ChangesPage } from "@dafne/frontend-changelog";');
    expect(read('apps/sales/web/package.json')).toContain('"@dafne/frontend-changelog": "workspace:*"');
  });
});

const LIB = 'packages/frontend/sales/invoices';

describe('frontend-resource in a lib', () => {
  const FIELDS = ['number:string:length=20:required', 'status:enum:values=draft|sent|paid:default=draft'];

  it('puts the data, actions, components and texts in a new lib, the pages in the app', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    const changes = await generate(frontendResourceGenerator, { name: 'invoice', lib: 'invoices', icon: 'ReceiptIcon' });
    expect(changes).toEqual(
      expect.arrayContaining([
        `CREATE ${LIB}/package.json`,
        `CREATE ${LIB}/src/index.ts`,
        `CREATE ${LIB}/src/types.ts`,
        `CREATE ${LIB}/src/server.ts`,
        `CREATE ${LIB}/src/invoices-table.ts`,
        `CREATE ${LIB}/src/actions.ts`,
        `CREATE ${LIB}/src/schema.ts`,
        `CREATE ${LIB}/src/messages/en.ts`,
        `CREATE ${LIB}/src/messages/it.ts`,
        `CREATE ${LIB}/src/messages/index.ts`,
        `CREATE ${LIB}/src/components/invoice-dialogs.tsx`,
        `CREATE ${LIB}/src/components/invoices-table.tsx`,
        `CREATE ${LIB}/src/components/invoice-table-actions.tsx`,
        `CREATE ${LIB}/src/components/invoice-detail.tsx`,
        `CREATE ${LIB}/src/components/invoice-detail-actions.tsx`,
        `CREATE ${LIB}/src/components/invoice-form.tsx`,
        'CREATE apps/sales/web/lib/invoices.ts',
        `CREATE ${PAGES}/page.tsx`,
        `CREATE ${PAGES}/[id]/page.tsx`,
        `CREATE ${PAGES}/[id]/load-invoice.ts`,
        `CREATE ${PAGES}/new/page.tsx`,
        `CREATE ${PAGES}/[id]/edit/page.tsx`,
        'UPDATE apps/sales/web/i18n/request.ts',
        'UPDATE apps/sales/web/i18n/global.d.ts',
        'UPDATE apps/sales/web/lib/navigation.ts',
      ]),
    );
    // lib/invoices.ts is the app's configuration of the lib, not the app's fetchers.
    expect(read('apps/sales/web/lib/invoices.ts')).not.toContain('listInvoices');
    expect(changes).not.toContain(`CREATE ${PAGES}/actions.ts`);

    // The package: exports, dependencies, wired into the app.
    const pkg = JSON.parse(read(`${LIB}/package.json`));
    expect(pkg.exports).toMatchObject({
      '.': './src/index.ts',
      './actions': './src/actions.ts',
      './server': './src/server.ts',
      './components/*': './src/components/*.tsx',
    });
    expect(pkg.dependencies).toMatchObject({ '@dafne/contracts': 'workspace:*', '@dafne/frontend-forms': 'workspace:*' });
    expect(pkg.peerDependencies['next-intl']).toBe('catalog:');
    expect(read('apps/sales/web/next.config.ts')).toContain('"@dafne/frontend-invoices"');
    expect(read(`${LIB}/src/index.ts`)).toContain('export * from "./invoices-table.ts";');
    expect(read(`${LIB}/src/index.ts`)).not.toContain('export {};');

    // The app: its table on /invoices, the pages import the lib.
    expect(read('apps/sales/web/lib/invoices.ts')).toMatch(/defineInvoicesTable\(\{\s*path: "\/invoices",\s*hidden: invoicesHiddenFields,\s*\}\)/);
    expect(read(`${LIB}/src/invoices-table.ts`)).toContain('hidden?: readonly Extract<keyof InvoiceDetail, string>[];');
    expect(read(`${PAGES}/page.tsx`)).toContain('from "@dafne/frontend-invoices/components/invoices-table"');
    expect(read(`${PAGES}/[id]/load-invoice.ts`)).toContain('from "@dafne/frontend-invoices/server"');

    // Each app can hide fields: lib/<lib>.ts lists them, before the table, the pages pass them on.
    const hidden = read('apps/sales/web/lib/invoices.ts');
    expect(hidden.indexOf('invoicesHiddenFields =')).toBeLessThan(hidden.indexOf('invoicesTable ='));
    expect(hidden).toContain('import type { InvoiceDetail } from "@dafne/contracts";');
    expect(hidden).toContain('export const invoicesHiddenFields = hiddenFields<InvoiceDetail>([]);');
    for (const page of ['page.tsx', '[id]/page.tsx', 'new/page.tsx', '[id]/edit/page.tsx']) {
      expect(read(`${PAGES}/${page}`)).toContain('<HiddenFields fields={invoicesHiddenFields}>');
      expect(read(`${PAGES}/${page}`)).toContain('import { invoicesHiddenFields, invoicesTable } from "@/lib/invoices";');
    }
    expect(read(`${LIB}/src/components/invoice-detail.tsx`)).toMatch(/<Detail\s+field="number"/);

    // The texts: the resource's in the lib, merged by the app.
    const en = read(`${LIB}/src/messages/en.ts`);
    expect(en).toContain('title: "Invoices"');
    expect(en).toMatch(/fields: \{[^}]*number: "Number"/);
    expect(en).toMatch(/status: \{[^}]*paid: "Paid"/);
    expect(read(`${LIB}/src/messages/it.ts`)).toContain('title: "Invoices"');
    expect(JSON.parse(read('apps/sales/web/messages/en.json')).invoices).toBeUndefined();
    expect(JSON.parse(read('apps/sales/web/messages/en.json')).nav.invoices).toBe('Invoices');
    const request = read('apps/sales/web/i18n/request.ts');
    expect(request).toContain('import { INVOICES_MESSAGES } from "@dafne/frontend-invoices";');
    expect(request).toContain('invoices: INVOICES_MESSAGES[resolved]');
    const types = read('apps/sales/web/i18n/global.d.ts');
    expect(types).toContain('import type { InvoicesMessages } from "@dafne/frontend-invoices";');
    expect(types).toContain('invoices: InvoicesMessages;');

    // Synced with the contract, in the lib's way.
    const table = read(`${LIB}/src/invoices-table.ts`);
    expect(table).not.toContain('INVOICE_STATUS_OPTIONS');
    expect(table).toContain('import { STATUS_OPTIONS } from "./schema.ts";');
    expect(read(`${LIB}/src/schema.ts`).match(/export const STATUS_OPTIONS = \[/g)).toHaveLength(1);
    expect(table).toContain('label: "invoices.fields.number" satisfies InvoicesMessageKey');
    expect(table).toContain('from "./messages/index.ts"');
    const columns = read(`${LIB}/src/components/invoices-table.tsx`);
    expect(columns).toContain('col.accessor("status"');
    expect(columns).toContain('href={`${path}/${encodeURIComponent(row.original.id)}`}');
    expect(columns).toContain('from "../invoices-table.ts"');
    // A value, not a type-only import.
    expect(columns).toMatch(/import \{[^}]*STATUS_OPTIONS[^}]*\} from "\.\.\/schema\.ts"/);
    expect(read(`${LIB}/src/components/invoice-form.tsx`)).toContain('name="number"');
    // The form uses the lib's hook, not the generic one.
    expect(read(`${LIB}/src/components/invoice-form.tsx`)).toContain('import { useAppForm } from "../form-hook.ts";');
    expect(read(`${LIB}/src/form-hook.ts`)).toContain('createAppFormHook({})');
    expect(read(`${LIB}/src/schema.ts`)).toContain('label: InvoicesMessageKey');
  });

  it("puts a new lib in the area of the resource's backend, or the one asked", async () => {
    await generate(backendResourceGenerator, { name: 'warehouse', area: 'core' });
    await generate(frontendResourceGenerator, { name: 'warehouse', lib: 'warehouses' });
    expect(JSON.parse(read('packages/frontend/core/warehouses/package.json')).nx.tags).toEqual(['scope:frontend', 'area:core']);
    await generate(backendResourceGenerator, { name: 'payment' });
    await generate(frontendResourceGenerator, { name: 'payment', lib: 'payments', area: 'core' });
    expect(read('packages/frontend/core/payments/src/payments-table.ts')).toContain('function definePaymentsTable');
  });

  it("puts the tables of a lib's resources in one configuration of the app, lib/<lib>.ts", async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(backendResourceGenerator, { name: 'payment' });
    await generate(frontendResourceGenerator, { name: 'invoice', lib: 'billing' });
    const changes = await generate(frontendResourceGenerator, { name: 'payment', lib: 'billing' });
    expect(changes).toContain('UPDATE apps/sales/web/lib/billing.ts');
    const config = read('apps/sales/web/lib/billing.ts');
    expect(config).toContain('import { defineInvoicesTable } from "@dafne/frontend-billing/invoices";');
    expect(config).toContain('import { definePaymentsTable } from "@dafne/frontend-billing/payments";');
    expect(config).toContain('import type { InvoiceDetail, PaymentDetail } from "@dafne/contracts";');
    expect(config).toMatch(/export const paymentsTable = definePaymentsTable\(\{\s*path: "\/payments",\s*hidden: paymentsHiddenFields,\s*\}\);/);
    expect(config.match(/import \{ hiddenFields \}/g)).toHaveLength(1);
    expect(read('apps/sales/web/app/[locale]/(app)/payments/page.tsx')).toContain('import { paymentsHiddenFields, paymentsTable } from "@/lib/billing";');
    // The parts find the lib, not the app, by lib/<lib>.ts.
    expect(resolveTarget(diskChanges(root), resourceNames('payment'), {})).toMatchObject({ kind: 'lib', lib: 'billing' });
  });

  it('finds an existing lib in any area', async () => {
    await generate(frontendLibGenerator, { name: 'billing', area: 'core' });
    await generate(backendResourceGenerator, { name: 'payment' });
    await generate(frontendResourceGenerator, { name: 'payment', lib: 'billing' });
    expect(read('packages/frontend/core/billing/src/payments/payments-table.ts')).toContain('function definePaymentsTable');
    expect(existsSync(join(root, 'packages/frontend/sales/billing'))).toBe(false);
    // Its parts go where it is, without --lib.
    expect(resolveTarget(diskChanges(root), resourceNames('payment'), {})).toMatchObject({
      kind: 'lib',
      area: 'core',
      dir: 'packages/frontend/core/billing/src/payments',
    });
  });

  it('puts a resource in a subfolder of a lib named otherwise', async () => {
    await generate(backendResourceGenerator, { name: 'payment' });
    await generate(frontendResourceGenerator, { name: 'payment', lib: 'billing' });
    const pkg = JSON.parse(read('packages/frontend/sales/billing/package.json'));
    expect(pkg.exports).toMatchObject({
      './payments': './src/payments/index.ts',
      './payments/server': './src/payments/server.ts',
      './payments/components/*': './src/payments/components/*.tsx',
    });
    expect(read('packages/frontend/sales/billing/src/payments/payments-table.ts')).toContain('function definePaymentsTable');
    // One hook for the lib, at its root: the subfolder's form goes up two levels.
    expect(read('packages/frontend/sales/billing/src/payments/components/payment-form.tsx')).toContain('import { useAppForm } from "../../form-hook.ts";');
    expect(existsSync(join(root, 'packages/frontend/sales/billing/src/form-hook.ts'))).toBe(true);
    expect(read('apps/sales/web/app/[locale]/(app)/payments/page.tsx')).toContain('from "@dafne/frontend-billing/payments/server"');
    expect(read('apps/sales/web/i18n/request.ts')).toContain('import { PAYMENTS_MESSAGES } from "@dafne/frontend-billing/payments";');
  });

  it('generates the parts where the resource already is', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(frontendDataGenerator, { name: 'invoice', lib: 'invoices' });
    const changes = await generate(frontendListGenerator, { name: 'invoice' });
    expect(changes).toContain(`CREATE ${LIB}/src/components/invoices-table.tsx`);
    expect(changes).toContain(`CREATE ${PAGES}/page.tsx`);
    // lib/invoices.ts is the app's configuration of the lib, not the app's fetchers.
    expect(read('apps/sales/web/lib/invoices.ts')).not.toContain('listInvoices');
  });

  it("adds a lib resource's pages to another app, leaving the lib as it is", async () => {
    await generate(frontendAppGenerator, { name: 'billing-web', port: 4100 });
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    await generate(frontendResourceGenerator, { name: 'invoice', lib: 'invoices' });
    const form = `${LIB}/src/components/invoice-form.tsx`;
    writeFileSync(join(root, form), `// edited\n${read(form)}`);

    const other = 'apps/billing/web/app/[locale]/(app)/invoices';
    const changes = await generate(frontendResourceGenerator, { name: 'invoice', app: 'billing-web' });
    expect(changes).toEqual(
      expect.arrayContaining([
        'CREATE apps/billing/web/lib/invoices.ts',
        `CREATE ${other}/page.tsx`,
        `CREATE ${other}/[id]/page.tsx`,
        `CREATE ${other}/[id]/load-invoice.ts`,
        `CREATE ${other}/new/page.tsx`,
        `CREATE ${other}/[id]/edit/page.tsx`,
        'UPDATE apps/billing/web/package.json',
        'UPDATE apps/billing/web/next.config.ts',
        'UPDATE apps/billing/web/i18n/request.ts',
        'UPDATE apps/billing/web/lib/navigation.ts',
      ]),
    );
    expect(changes.filter((change) => change.includes(`${LIB}/src/`))).toEqual([]);
    expect(read(form).startsWith('// edited\n')).toBe(true);
    // Its own hidden fields, next to sales-web's.
    expect(read('apps/billing/web/lib/invoices.ts')).toContain('export const invoicesHiddenFields');
    expect(read('apps/billing/web/lib/invoices.ts')).toContain('hidden: invoicesHiddenFields');
    expect(read(`${other}/page.tsx`)).toContain('from "@dafne/frontend-invoices/components/invoices-table"');
    expect(read('apps/billing/web/next.config.ts')).toContain('"@dafne/frontend-invoices"');
    expect(read('apps/billing/web/i18n/request.ts')).toContain('invoices: INVOICES_MESSAGES[resolved]');

    // Once per app.
    await expect(generate(frontendResourceGenerator, { name: 'invoice', app: 'billing-web' })).rejects.toThrow(`${other} already exists`);
    await expect(generate(frontendResourceGenerator, { name: 'invoice' })).rejects.toThrow(`${PAGES} already exists`);
  });

  it("adds one part of a lib resource to another app, with the lib's wiring", async () => {
    await generate(frontendAppGenerator, { name: 'billing-web', port: 4100 });
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(frontendResourceGenerator, { name: 'invoice', lib: 'invoices' });
    const changes = await generate(frontendListGenerator, { name: 'invoice', app: 'billing-web' });
    expect(changes).toEqual(
      expect.arrayContaining(['CREATE apps/billing/web/lib/invoices.ts', 'CREATE apps/billing/web/app/[locale]/(app)/invoices/page.tsx']),
    );
    expect(changes.filter((change) => change.includes(`${LIB}/src/`))).toEqual([]);
  });

  it('refuses a lib for a resource whose pages are in the app', async () => {
    await generate(frontendDataGenerator, { name: 'invoice' });
    await expect(generate(frontendListGenerator, { name: 'invoice', lib: 'invoices' })).rejects.toThrow('apps/sales/web already');
  });

  it('syncs a lib resource with its contract, its texts included', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['name:string:required', ...FIELDS] });
    await generate(frontendResourceGenerator, { name: 'invoice', lib: 'invoices' });
    vi.spyOn(logger, 'info').mockImplementation(() => {});
    await generate(removeBackendDbColumnGenerator, { name: 'invoices', columns: ['number', 'status'] });
    await generate(frontendResourceSyncGenerator, { name: 'invoices' });
    vi.restoreAllMocks();
    const columns = read(`${LIB}/src/components/invoices-table.tsx`);
    expect(columns).not.toMatch(/accessor\("(number|status)"/);
    expect(columns).toContain('col.accessor("name"');
    expect(read(`${LIB}/src/invoices-table.ts`)).not.toContain('INVOICE_STATUS_OPTIONS');
    expect(read(`${LIB}/src/components/invoice-form.tsx`)).not.toContain('name="status"');
    const en = read(`${LIB}/src/messages/en.ts`);
    expect(en).not.toMatch(/number: "Number"|paid: "Paid"/);
    expect(en).toContain('name: "Name"');
  });
});

describe('remove-backend-db-column', () => {
  const FIELDS = ['name:string:required', 'number:string:length=20:required', 'status:enum:values=draft|sent|paid:default=draft'];

  it('removes the columns from the table, the contract, the service, the specs and the messages', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: FIELDS });
    const changes = await generate(removeBackendDbColumnGenerator, { name: 'invoices', columns: ['name', 'status'] });
    expect(changes).toEqual(
      expect.arrayContaining([
        'UPDATE packages/backend/sales/database-sales/src/tables/invoices.ts',
        'UPDATE packages/contracts/src/sales/invoices.ts',
        'UPDATE packages/backend/sales/invoices/src/invoices.service.ts',
      ]),
    );
    const table = read('packages/backend/sales/database-sales/src/tables/invoices.ts');
    expect(table).not.toMatch(/\bname:|status:|invoice_name_idx/);
    expect(table).toContain("number: varchar('number'");
    const contract = read('packages/contracts/src/sales/invoices.ts');
    expect(contract).not.toMatch(/\bname: requiredText|INVOICE_STATUSES|InvoiceStatus|status/);
    expect(contract).toContain('/** Defaults to id. */');
    const service = read('packages/backend/sales/invoices/src/invoices.service.ts');
    expect(service).toContain("sortBy = 'id'");
    expect(service).not.toMatch(/body\.name|invoice\.name/);
    // The specs follow: the default order, the filter test, the expected rows and failures.
    const serviceSpec = read('packages/backend/sales/invoices/src/invoices.service.spec.ts');
    expect(serviceSpec).toContain('desc(invoice.id)');
    expect(serviceSpec).not.toMatch(/invoice\.name\b|body\(\{ name/);
    const contractSpec = read('packages/contracts/src/sales/invoices.spec.ts');
    expect(contractSpec).not.toMatch(/rejects a blank name|name: /);
    expect(read('packages/contracts/src/messages/en.ts')).not.toContain('invoices: {\n    notFound: \'Invoice not found\',\n    name:');
    expect(read('packages/contracts/src/messages/en.ts')).toMatch(/number: \{ required:/);
  });

  it('refuses a column the table lacks', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    await expect(generate(removeBackendDbColumnGenerator, { name: 'invoice', columns: ['nope'] })).rejects.toThrow('no "nope" column');
  });
});

describe('contract-sync', () => {
  const TABLE = 'packages/backend/sales/database-sales/src/tables/invoices.ts';

  it('brings the contract, the service and the specs in line with the table', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['name:string:required'] });
    // A column added to the table by hand.
    writeFileSync(join(root, TABLE), read(TABLE).replace(/(\n\s*name: )/, "\n    notes: text('notes'),$1"));
    vi.spyOn(logger, 'info').mockImplementation(() => {});
    const changes = await generate(contractSyncGenerator, { name: 'invoices' });
    expect(changes).toEqual(
      expect.arrayContaining(['UPDATE packages/contracts/src/sales/invoices.ts', 'UPDATE packages/backend/sales/invoices/src/invoices.service.ts']),
    );
    expect(read('packages/contracts/src/sales/invoices.ts')).toMatch(/\bnotes\b/);
    expect(read('packages/backend/sales/invoices/src/invoices.service.ts')).toContain('body.notes');
    vi.restoreAllMocks();
  });

  it('leaves the service alone with service: false, and syncs every contract with all', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['name:string:required'] });
    writeFileSync(join(root, TABLE), read(TABLE).replace(/(\n\s*name: )/, "\n    notes: text('notes'),$1"));
    vi.spyOn(logger, 'info').mockImplementation(() => {});
    const changes = await generate(contractSyncGenerator, { all: true, service: false });
    expect(changes).toContain('UPDATE packages/contracts/src/sales/invoices.ts');
    expect(changes).not.toContain('UPDATE packages/backend/sales/invoices/src/invoices.service.ts');
    vi.restoreAllMocks();
  });

  it('needs a resource or all', async () => {
    await expect(generate(contractSyncGenerator, {})).rejects.toThrow('Missing argument');
  });
});

describe('frontend-resource-sync', () => {
  it('removes from the pages what the contract dropped, and adds what it gained', async () => {
    await generate(backendResourceGenerator, {
      name: 'invoice',
      fields: ['name:string:required', 'number:string:length=20:required', 'status:enum:values=draft|sent|paid:default=draft'],
    });
    await generate(frontendResourceGenerator, { name: 'invoice' });
    await generate(removeBackendDbColumnGenerator, { name: 'invoice', columns: ['number', 'status'] });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    vi.spyOn(logger, 'info').mockImplementation(() => {});
    await generate(frontendResourceSyncGenerator, { name: 'invoices' });
    expect(read(`${PAGES}/invoice-form.tsx`)).not.toMatch(/name="number"|name="status"|STATUS_OPTIONS|statusOptions/);
    expect(read(`${PAGES}/invoice-form.tsx`)).toContain('name="name"');
    // The enum went from the contract: its labels and their imports go too.
    expect(read(`${PAGES}/schema.ts`)).not.toMatch(/STATUS_OPTIONS|InvoiceStatus/);
    expect(read('apps/sales/web/lib/invoices-table.ts')).not.toMatch(/INVOICE_STATUS_OPTIONS|InvoiceStatus/);
    expect(read(`${PAGES}/invoice-detail.tsx`)).not.toMatch(/INVOICE_STATUS_OPTIONS|useOptionLabel/);
    expect(read(`${PAGES}/schema.ts`)).not.toMatch(/number: /);
    expect(read(`${PAGES}/invoices-table.tsx`)).not.toContain('col.accessor("number"');
    const table = read('apps/sales/web/lib/invoices-table.ts');
    expect(table).not.toMatch(/"number"|"status"/);
    expect(JSON.parse(read('apps/sales/web/messages/en.json')).invoices.fields.number).toBeUndefined();
    // Nothing left to read the field: no warning about it.
    expect(warn.mock.calls.flat().join('\n')).not.toContain('invoice.number');
    vi.restoreAllMocks();
  });

  it('keeps what the contract dropped with keep, and reports reads it can not remove', async () => {
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['name:string:required'] });
    await generate(frontendResourceGenerator, { name: 'invoice' });
    // The user made the name the page title (the generated one shows the id).
    const page = `${PAGES}/[id]/page.tsx`;
    writeFileSync(
      join(root, page),
      read(page).replace('{`${t("invoices.singular")} ${invoice.id}`}\n        </PageContentTitle>', '{invoice.name}\n        </PageContentTitle>'),
    );
    expect(read(page)).toContain('{invoice.name}\n        </PageContentTitle>');
    await generate(removeBackendDbColumnGenerator, { name: 'invoice', columns: ['name'] });
    const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {});
    vi.spyOn(logger, 'info').mockImplementation(() => {});
    await generate(frontendResourceSyncGenerator, { name: 'invoice', keep: true });
    expect(read(`${PAGES}/invoice-form.tsx`)).toContain('name="name"');
    // With keep, the title's read of invoice.name is listed, left to fix.
    expect(warn.mock.calls.flat().join('\n')).toMatch(/\[id\]\/page\.tsx:\d+: invoice\.name/);
    warn.mockClear();
    await generate(frontendResourceSyncGenerator, { name: 'invoice' });
    expect(read(`${PAGES}/invoice-form.tsx`)).not.toContain('name="name"');
    // Otherwise the record's label takes its place.
    expect(read(page)).toContain('{`${t("invoices.singular")} ${invoice.id}`}\n        </PageContentTitle>');
    expect(warn.mock.calls.flat().join('\n')).not.toContain('invoice.name');
    vi.restoreAllMocks();
  });

  it('syncs the pages in the app that has them, without --app', async () => {
    await generate(frontendAppGenerator, { name: 'billing-web', port: 4100 });
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(frontendResourceGenerator, { name: 'invoice', app: 'billing-web' });
    await generate(backendResourceGenerator, { name: 'invoice', fields: ['note:string'], force: true });
    vi.spyOn(logger, 'info').mockImplementation(() => {});
    const changes = await generate(frontendResourceSyncGenerator, { name: 'invoice' });
    expect(changes).toContain('UPDATE apps/billing/web/app/[locale]/(app)/invoices/invoice-form.tsx');
    expect(read('apps/billing/web/app/[locale]/(app)/invoices/invoice-form.tsx')).toContain('name="note"');
    expect(existsSync(join(root, PAGES))).toBe(false);
    vi.restoreAllMocks();
  });

  it('asks for --app when several apps have the pages', async () => {
    await generate(frontendAppGenerator, { name: 'billing-web', port: 4100 });
    await generate(backendResourceGenerator, { name: 'invoice' });
    await generate(frontendResourceGenerator, { name: 'invoice' });
    await generate(frontendResourceGenerator, { name: 'invoice', app: 'billing-web' });
    await expect(generate(frontendResourceSyncGenerator, { name: 'invoice' })).rejects.toThrow('invoices has pages in billing-web, sales-web: pass --app.');
  });
});

describe('frontend parts', () => {
  it('generates a part with the parts it needs, and only those', async () => {
    await generate(backendResourceGenerator, { name: 'invoice' });
    const changes = await generate(frontendDetailGenerator, { name: 'invoice' });
    expect(changes).toEqual(
      expect.arrayContaining([
        'CREATE apps/sales/web/lib/invoices.ts',
        `CREATE ${PAGES}/actions.ts`,
        `CREATE ${PAGES}/invoice-detail.tsx`,
        `CREATE ${PAGES}/[id]/page.tsx`,
      ]),
    );
    expect(changes).not.toContain(`CREATE ${PAGES}/page.tsx`);
    expect(changes).not.toContain(`CREATE ${PAGES}/invoice-form.tsx`);
    expect(changes).not.toContain('UPDATE apps/sales/web/lib/navigation.ts');
  });

  it('adds a sidebar link once, in a new section when asked', async () => {
    await generate(frontendNavGenerator, { name: 'invoice', section: 'Billing' });
    await generate(frontendNavGenerator, { name: 'invoice', section: 'Billing' });
    const nav = read('apps/sales/web/lib/navigation.ts');
    expect(nav.match(/url: "\/invoices"/g)).toHaveLength(2); // the section's and the link's
    expect(nav).toContain('label: "billing"');
    expect(JSON.parse(read('apps/sales/web/messages/en.json')).nav.billing).toBe('Billing');
  });
});

describe('frontend-app', () => {
  it('creates a Next app like sales-web, without its resources', async () => {
    const changes = await generate(frontendAppGenerator, { name: 'billing-web', port: 4100 });
    const pkg = JSON.parse(read('apps/billing/web/package.json'));
    expect(pkg.name).toBe('@dafne/billing-web');
    expect(pkg.scripts.dev).toBe('next dev --port 4100');
    expect(pkg.nx.tags).toEqual(['scope:frontend']);
    // `dafne dev` serves it at https://billing-web.dafne.localhost.
    expect(pkg.dafne.dev).toEqual({ host: 'billing-web', port: 4100 });
    expect(read('apps/billing/web/.env.example')).toContain('APP_URL=https://billing-web.dafne.localhost');
    // Its name in app_access: only its users get in, the others see /no-access.
    expect(read('apps/billing/web/.env.example')).toContain('APP_NAME=billing');
    expect(read('apps/billing/web/lib/session.ts')).toContain('app: APP_NAME,');
    expect(changes).toContain('CREATE apps/billing/web/app/[locale]/(auth)/no-access/page.tsx');
    expect(read('apps/billing/web/next.config.ts')).toContain('allowedDevOrigins: ["*.dafne.localhost"]');
    // In its area's folder (apps/billing/web): the workspace root is three levels up.
    expect(read('apps/billing/web/next.config.ts')).toContain('const root = path.join(__dirname, "../../..");');
    expect(read('apps/billing/web/eslint.config.mjs')).toContain('"../../../packages/frontend/eslint.config.mjs"');
    expect(read('apps/billing/web/package.json')).toContain("readFileSync('apps/billing/web/.env','utf8')");
    expect(read('apps/billing/web/.gitignore')).toContain('/.next/');
    expect(changes).toContain('CREATE apps/billing/web/app/favicon.ico');
    // Sign-in and the account are the central sign-in's (apps/auth/web).
    expect(changes.filter((change) => /\/account\/|sign-in|sign-up|verify-email|two-factor|avatar/.test(change))).toEqual([]);
    expect(read('apps/billing/web/.env.example')).toContain('AUTH_WEB_URL=https://auth.dafne.localhost');
    expect(read('apps/billing/web/proxy.ts')).toContain('signInUrl(AUTH_WEB_URL, `${APP_URL}${pathname}${search}`)');
    expect(read('apps/billing/web/app/[locale]/(app)/layout.tsx')).toContain('account: accountUrl(AUTH_WEB_URL, APP_URL),');
    expect(changes.filter((change) => /customers|products|activities|users|country|geo/.test(change))).toEqual([]);
    const en = JSON.parse(read('apps/billing/web/messages/en.json'));
    expect(en.nav.tagline).toBe('Billing web');
    expect(en.customers).toBeUndefined();
    expect(read('apps/billing/web/lib/navigation.ts')).not.toContain('customers');
    // Admins reach the users, groups and security settings on apps/auth/web, as in sales-web.
    const nav = read('apps/billing/web/lib/navigation.ts');
    for (const url of ['/admin/users', '/admin/user-groups', '/admin/security-settings']) {
      expect(nav).toContain(`url: "${url}"`);
    }
    expect(en.nav.securitySettings).toBe('Security');
    expect(read('apps/billing/web/app/[locale]/(app)/layout.tsx')).toContain('authWeb={{ url: AUTH_WEB_URL, returnTo: APP_URL }}');
    // <Can> needs the user's permissions: without the provider it allows nothing.
    expect(pkg.dependencies['@dafne/frontend-permissions']).toBe('workspace:*');
    expect(read('apps/billing/web/next.config.ts')).toContain('"@dafne/frontend-permissions"');
    const layout = read('apps/billing/web/app/[locale]/(app)/layout.tsx');
    expect(layout).toContain('<PermissionsProvider permissions={loadMyPermissions()}>');
  });

  it('takes the first 4xxx port no app claims', async () => {
    // sales-web's `next dev --port 4000`; 4001 in an app's .env.
    mkdirSync(join(root, 'apps/auth/api'), { recursive: true });
    writeFileSync(join(root, 'apps/auth/api/package.json'), JSON.stringify({ name: '@dafne/auth-api' }));
    writeFileSync(join(root, 'apps/auth/api/.env'), 'PORT=4001\n');
    await generate(frontendAppGenerator, { name: 'billing-web' });
    const pkg = JSON.parse(read('apps/billing/web/package.json'));
    expect(pkg.dafne.dev.port).toBe(4002);
    expect(pkg.scripts.dev).toBe('next dev --port 4002');
    await generate(frontendAppGenerator, { name: 'stock-web' });
    expect(JSON.parse(read('apps/stock/web/package.json')).dafne.dev.port).toBe(4003);
  });

  it('takes the app name given', async () => {
    await generate(frontendAppGenerator, { name: 'billing-web', appName: 'invoicing' });
    expect(read('apps/billing/web/.env.example')).toContain('APP_NAME=invoicing');
  });

  it('takes the pages of a resource and the frontend libs', async () => {
    await generate(frontendAppGenerator, { name: 'billing-web' });
    await generate(frontendResourceGenerator, { name: 'invoice', app: 'billing-web' });
    await generate(frontendLibGenerator, { name: 'charts', app: 'billing-web' });
    expect(read('apps/billing/web/app/[locale]/(app)/invoices/page.tsx')).toContain('InvoicesPage');
    expect(read('apps/billing/web/lib/navigation.ts')).toContain('url: "/invoices"');
    expect(JSON.parse(read('apps/billing/web/messages/it.json')).invoices.title).toBe('Invoices');
    expect(read('apps/billing/web/next.config.ts')).toContain('"@dafne/frontend-charts"');
    expect(read('apps/billing/web/package.json')).toContain('"@dafne/frontend-charts": "workspace:*"');
    expect(read('apps/sales/web/package.json')).not.toContain('frontend-charts');
  });
});
