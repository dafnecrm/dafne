import * as p from "@clack/prompts";
import { Command } from "commander";
import { FsTree } from "nx/src/generators/tree.js";
import { Changes } from "../core/changes.ts";
import { findWorkspaceRoot, runNx } from "../core/nx.ts";
import { schemaPackages } from "../core/workspace.ts";
import { cancelled, interactive } from "./field-prompts.ts";

/*
 * `dafne db …`: the migrations of the database's schemas, through the
 * targets of @dafne/backend-migrator and of the schema packages
 * (`"dafne": { "schema": … }` in their package.json).
 */

const MIGRATOR = "@dafne/backend-migrator";
const DEFAULT_DATABASE_PACKAGE = "@dafne/backend-database-sales";

/** Runs drizzle-kit generate for a schema package (`dafne db generate`). */
export function generateMigration(
  root: string,
  project: string = DEFAULT_DATABASE_PACKAGE,
  options: { name?: string; custom?: boolean } = {},
) {
  const args = ["run", `${project}:migration:generate`, "--"];
  if (options.name) {
    args.push("--name", options.name);
  }
  if (options.custom) {
    args.push("--custom");
  }
  return runNx(root, args);
}

/**
 * The schema package to generate for: the one given (checked), else asked
 * among every schema package (unless -y or no terminal: the sales one).
 */
async function schemaPackage(
  root: string,
  project: string | undefined,
  options: { yes?: boolean },
): Promise<string> {
  const packages = schemaPackages(new Changes(new FsTree(root, false)));
  if (project) {
    if (!packages.some((pkg) => pkg.name === project)) {
      throw new Error(
        `${project} isn't a schema package: one of ${packages.map((pkg) => pkg.name).join(", ")}.`,
      );
    }
    return project;
  }
  if (!interactive(options) || packages.length < 2) {
    return packages.length === 1 ? packages[0].name : DEFAULT_DATABASE_PACKAGE;
  }
  return cancelled<string>(
    await p.select<string>({
      message: "Which schema package?",
      initialValue: DEFAULT_DATABASE_PACKAGE,
      options: packages.map((pkg) => ({
        value: pkg.name,
        label: pkg.name,
        hint: `schema ${pkg.schema}, ${pkg.dir}`,
      })),
    }),
  );
}

export function dbCommand() {
  const db = new Command("db").description(
    "The database: create it, and its migrations (every schema, one order)",
  );

  db.command("create")
    .description(
      "Create the database and its owner from MIGRATIONS_DATABASE_URL, as the superuser of ADMIN_DATABASE_URL",
    )
    .option("--admin-url <url>", "superuser URL, instead of ADMIN_DATABASE_URL")
    .option("--icu-locale <locale>", "ICU locale of the database (default und)")
    .option("--locale <locale>", "LC_COLLATE / LC_CTYPE (default C.UTF-8)")
    .action(
      async (options: {
        adminUrl?: string;
        icuLocale?: string;
        locale?: string;
      }) => {
        const args = ["run", `${MIGRATOR}:create-database`, "--"];
        if (options.adminUrl) {
          args.push("--admin-url", options.adminUrl);
        }
        if (options.icuLocale) {
          args.push("--icu-locale", options.icuLocale);
        }
        if (options.locale) {
          args.push("--locale", options.locale);
        }
        process.exitCode = await runNx(findWorkspaceRoot(), args);
      },
    );

  db.command("migrate")
    .description(
      "Apply the pending migrations of every schema (MIGRATIONS_DATABASE_URL)",
    )
    .action(async () => {
      process.exitCode = await runNx(findWorkspaceRoot(), [
        "run",
        `${MIGRATOR}:migrate`,
      ]);
    });

  db.command("generate")
    .description(
      "Generate a migration from the table changes of a schema package (drizzle-kit)",
    )
    .argument(
      "[project]",
      `schema package, e.g. @dafne/backend-database-core (asked when missing; with -y or no terminal: ${DEFAULT_DATABASE_PACKAGE})`,
    )
    .option("--name <name>", "migration name, e.g. add-invoice")
    .option("--custom", "an empty migration, for SQL written by hand")
    .option("-y, --yes", `don't ask: ${DEFAULT_DATABASE_PACKAGE} unless a package is given`)
    .action(
      async (
        project: string | undefined,
        options: { name?: string; custom?: boolean; yes?: boolean },
      ) => {
        const root = findWorkspaceRoot();
        let pkg: string;
        try {
          pkg = await schemaPackage(root, project, options);
        } catch (error) {
          p.log.error((error as Error).message);
          process.exitCode = 1;
          return;
        }
        process.exitCode = await generateMigration(root, pkg, options);
      },
    );

  return db;
}
