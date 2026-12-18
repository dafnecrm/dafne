import { Injectable } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { PERMISSION_KEYS, type Permission, type PermissionSubject } from '@dafne/contracts';
import { CAN, type CanMetadata } from './can.decorator.js';

/**
 * The permissions a group can be given in this app: every action of the
 * catalog (contracts/permissions.ts) on the subjects this app's routes
 * check with @Can(). A subject's other actions count too (changeStatus is
 * checked in the handler, the assistant's tools by their needs). The
 * catalog is shared by every app; this is this app's part of it.
 */
@Injectable()
export class PermissionCatalog {
  private cached?: Permission[];

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {}

  /** In the catalog's order. The controllers don't change: read once. */
  permissions(): Permission[] {
    this.cached ??= this.load();
    return this.cached;
  }

  has(permission: string): boolean {
    return (this.permissions() as string[]).includes(permission);
  }

  private load(): Permission[] {
    const subjects = new Set<PermissionSubject>();
    const add = (target: object | undefined) => {
      const required = target && this.reflector.get<CanMetadata | undefined>(CAN, target as never);
      if (required) {
        subjects.add(required.subject);
      }
    };
    for (const { instance, metatype } of this.discovery.getControllers()) {
      if (!instance || !metatype) {
        continue;
      }
      add(metatype);
      const prototype = Object.getPrototypeOf(instance) as Record<string, object>;
      for (const name of this.scanner.getAllMethodNames(prototype)) {
        add(prototype[name]);
      }
    }
    return PERMISSION_KEYS.filter((permission) => subjects.has(permission.split('.')[0] as PermissionSubject));
  }
}
