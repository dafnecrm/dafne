import { Injectable, Module, type DynamicModule, type ModuleMetadata, type Type } from '@nestjs/common';
import type { Tool } from 'ai';
import type { AssistantToolkit, ReadToolName, WriteTool, WriteToolName } from './toolkit.js';

/**
 * The toolkits of the app, as `AssistantToolsModule.forFeature` adds them:
 * one instance in the app (AssistantToolsModule is static), whoever adds
 * to it.
 */
@Injectable()
export class AssistantToolsRegistry {
  private readonly toolkits: AssistantToolkit[] = [];

  add(toolkit: AssistantToolkit): void {
    this.toolkits.push(toolkit);
  }

  /** Every read tool, by name. */
  readTools(): Partial<Record<ReadToolName, Tool>> {
    return Object.assign({}, ...this.toolkits.map((toolkit) => toolkit.readTools()));
  }

  /** Every write tool, by name. */
  writeTools(): Partial<Record<WriteToolName, WriteTool<unknown>>> {
    return Object.assign({}, ...this.toolkits.map((toolkit) => toolkit.writeTools()));
  }
}

export interface AssistantToolsFeatureOptions {
  /** Modules whose exported providers (the services) the toolkit needs. */
  imports?: ModuleMetadata['imports'];
}

/** The module `forFeature` returns. */
@Module({})
class AssistantToolsFeatureModule {}

/** Makes each `forFeature` registration's provider token unique. */
let registrations = 0;

/**
 * The assistant's tools. AssistantModule imports it (AssistantTools builds a
 * conversation's toolset from the registry); a lib adds its toolkit with
 * `AssistantToolsModule.forFeature(SalesAssistantToolkit, { imports: [SalesOrdersModule] })`.
 */
@Module({
  providers: [AssistantToolsRegistry],
  exports: [AssistantToolsRegistry],
})
export class AssistantToolsModule {
  static forFeature(toolkit: Type<AssistantToolkit>, options: AssistantToolsFeatureOptions = {}): DynamicModule {
    registrations += 1;
    return {
      module: AssistantToolsFeatureModule,
      imports: [AssistantToolsModule, ...(options.imports ?? [])],
      providers: [
        toolkit,
        {
          provide: `dafne:assistant-toolkit:${toolkit.name}:${registrations}`,
          inject: [AssistantToolsRegistry, toolkit],
          useFactory: (registry: AssistantToolsRegistry, instance: AssistantToolkit) => {
            registry.add(instance);
            return toolkit.name;
          },
        },
      ],
    };
  }
}
