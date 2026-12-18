import { Controller, Get, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DiscoveryModule } from '@nestjs/core';
import { PERMISSIONS } from '@dafne/contracts';
import { CAN } from './can.decorator.js';
import { PermissionCatalog } from './permission-catalog.js';

// @Can() also sets a guard: its metadata alone is enough here.
const can = (action: string, subject: string) => (target: object, key?: string, descriptor?: PropertyDescriptor) =>
  Reflect.defineMetadata(CAN, { action, subject }, descriptor?.value ?? target);

@Controller('products')
class ProductsController {
  @Post()
  @can('create', 'Product')
  create() {}

  @Get()
  list() {}
}

@can('update', 'Uom')
@Controller('uoms')
class UomsController {}

@Controller('health')
class HealthController {}

describe('PermissionCatalog', () => {
  it("lists every action of the subjects the app's routes check, in the catalog's order", async () => {
    const app = await Test.createTestingModule({
      imports: [DiscoveryModule],
      controllers: [HealthController, UomsController, ProductsController],
      providers: [PermissionCatalog],
    }).compile();
    const catalog = app.get(PermissionCatalog);
    expect(catalog.permissions()).toEqual([
      ...PERMISSIONS.Product.map((action) => `Product.${action}`),
      ...PERMISSIONS.Uom.map((action) => `Uom.${action}`),
    ]);
    expect(catalog.has('Product.delete')).toBe(true);
    expect(catalog.has('Customer.create')).toBe(false);
  });
});
