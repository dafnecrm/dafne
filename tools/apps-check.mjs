#!/usr/bin/env node
/*
 * Lists every app's HTTP port and database URL, read from its `.env`
 * (apps/<app>/.env), and the ports two of them claim: two apps, or an app
 * and a service of compose.yaml (db, redis, gotenberg, the Grafana stack).
 * Exits 1 on a conflict. Run: `pnpm ports`.
 *
 * An app's port is `PORT` in its .env, else `dafne.dev.port` of its
 * package.json, the default its main.ts (or `next dev --port`) uses too.
 * A service's port is its `DAFNE_<X>_PORT` (the environment, then the
 * root .env, as compose reads it), else the default of compose.yaml.
 * Database passwords are masked.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");

/** KEY=VALUE lines of a .env file (comments, blank lines and `export` skipped). */
function readEnv(file) {
  const env = {};
  if (!existsSync(file)) {
    return env;
  }
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match) {
      continue;
    }
    let value = match[2];
    const quoted = /^(["'])(.*)\1$/.exec(value);
    if (quoted) {
      value = quoted[2];
    } else {
      value = value.replace(/\s+#.*$/, "");
    }
    env[match[1]] = value;
  }
  return env;
}

/** The URL with its password replaced by ***. */
function maskPassword(url) {
  return url.replace(/(:\/\/[^:/@]+:)[^@]+@/, "$1***@");
}

/** The apps: every apps/<app> with a package.json, its .env and port. */
function apps() {
  const dir = join(root, "apps");
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(dir, entry.name, "package.json")))
    .map((entry) => {
      const appDir = join(dir, entry.name);
      const pkg = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));
      const hasEnv = existsSync(join(appDir, ".env"));
      const env = readEnv(join(appDir, ".env"));
      const devPort = pkg.dafne?.dev?.port;
      let port = null;
      let source = "";
      if (env.PORT) {
        port = Number(env.PORT);
        source = ".env";
      } else if (devPort !== undefined) {
        port = Number(devPort);
        source = "package.json";
      }
      return {
        name: entry.name,
        hasEnv,
        port,
        source,
        database: env.DATABASE_URL ? maskPassword(env.DATABASE_URL) : null,
      };
    })
    // Apps with neither a port nor a .env (e.g. the docs site) serve nothing here.
    .filter((app) => app.port !== null || app.hasEnv);
}

/** compose.yaml's published ports: `"127.0.0.1:${DAFNE_X_PORT:-1234}:5678"` under a service. */
function services() {
  const file = join(root, "compose.yaml");
  if (!existsSync(file)) {
    return [];
  }
  const rootEnv = readEnv(join(root, ".env"));
  const found = [];
  let service = null;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (/^\S/.test(line)) {
      service = null;
    }
    const name = /^ {2}([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (name) {
      service = name[1];
      continue;
    }
    const port = /^\s+-\s+"?(?:[\d.]+:)?(?:\$\{(\w+):-(\d+)\}|(\d+)):\d+(?:\/\w+)?"?\s*$/.exec(line);
    if (service && port) {
      const [, variable, fallback, fixed] = port;
      const value = variable ? (process.env[variable] ?? rootEnv[variable] ?? fallback) : fixed;
      found.push({ name: service, port: Number(value), source: variable ?? "compose.yaml" });
    }
  }
  return found;
}

const appList = apps();
const serviceList = services();

const rows = [
  ["APP", "PORT", "FROM", "DATABASE_URL"],
  ...appList.map((app) => [
    app.name,
    app.port === null ? "-" : String(app.port),
    app.hasEnv ? app.source || "-" : `${app.source || "-"} (no .env)`,
    app.database ?? "-",
  ]),
];
const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => row[i].length)));
for (const row of rows) {
  console.log(row.map((cell, i) => cell.padEnd(widths[i])).join("  ").trimEnd());
}

// Who claims each port: the apps, then the compose services.
const claims = new Map();
for (const { name, port } of appList) {
  if (port !== null) {
    claims.set(port, [...(claims.get(port) ?? []), `app ${name}`]);
  }
}
for (const { name, port } of serviceList) {
  claims.set(port, [...(claims.get(port) ?? []), `service ${name}`]);
}
const conflicts = [...claims].filter(([, owners]) => owners.length > 1 && owners.some((o) => o.startsWith("app ")));

console.log("");
if (conflicts.length === 0) {
  console.log("No port conflicts.");
} else {
  console.log("Port conflicts:");
  for (const [port, owners] of conflicts) {
    console.log(`  ${port}: ${owners.join(", ")}`);
  }
  process.exitCode = 1;
}
