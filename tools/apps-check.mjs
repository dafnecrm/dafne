#!/usr/bin/env node
/*
 * Lists every app's HTTP port and database URL, read from its `.env`
 * (apps/<app>/.env or apps/<area>/<app>/.env), the backend URLs of the frontend apps (a
 * `next.config.*`) with the app each one reaches, and the ports two of
 * them claim: two apps, or an app and a service of compose.yaml (db,
 * redis, gotenberg, the Grafana stack). Exits 1 on a conflict or on a
 * backend URL that reaches no app. Run: `pnpm apps-check`.
 *
 * An app's port is `PORT` in its .env, else `dafne.dev.port` of its
 * package.json, the default its main.ts (or `next dev --port`) uses too.
 * A service's port is its `DAFNE_<X>_PORT` (the environment, then the
 * root .env, as compose reads it), else the default of compose.yaml.
 * A frontend's backend URLs are its `*_URL` variables but its own
 * (APP_URL), the central sign-in's (AUTH_WEB_URL), Faro's and
 * OpenTelemetry's; one reaches the app of its port
 * (localhost) or of its dev host (`<host>.dafne.localhost`, the dev
 * proxy). Database passwords are masked.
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

/** Variables ending in _URL that aren't a backend's (AUTH_WEB_URL: the central sign-in's public URL, for the browser). */
const NOT_BACKEND = /^(APP_URL|AUTH_WEB_URL|FARO_URL|OTEL_\w+)$/;

/**
 * A frontend's backend URLs: its `*_URL` variables, sorted, without
 * NOT_BACKEND, then the apps' APIs of APP_API_URLS (`name=URL`,
 * comma-separated: apps/auth/web's, for the groups' permissions), as
 * `APP_API_URLS[name]`.
 */
function backendUrls(env) {
  const single = Object.keys(env)
    .filter((key) => key.endsWith("_URL") && !NOT_BACKEND.test(key) && /^https?:\/\//.test(env[key]))
    .sort()
    .map((key) => ({ key, url: env[key] }));
  const apis = (env.APP_API_URLS ?? "")
    .split(",")
    .map((entry) => entry.split("=").map((part) => part.trim()))
    .filter(([name, url]) => name && url)
    .map(([name, url]) => ({ key: `APP_API_URLS[${name}]`, url }));
  return [...single, ...apis];
}

/** The app a URL reaches: by port on localhost, by dev host on the dev proxy's domain. */
function targetOf(url, appList) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { problem: "not a URL" };
  }
  const host = parsed.hostname;
  if (host === "localhost" || host === "127.0.0.1" || host === "[::1]") {
    const port = Number(parsed.port || (parsed.protocol === "https:" ? 443 : 80));
    const app = appList.find((a) => a.port === port);
    return app ? { app: app.name } : { problem: `no app on port ${port}` };
  }
  const dev = /^([a-z0-9-]+)\.dafne\.localhost$/.exec(host);
  if (dev) {
    const app = appList.find((a) => a.devHost === dev[1]);
    return app ? { app: `${app.name} (dev proxy)` } : { problem: `no app with dev host ${dev[1]}` };
  }
  return { app: "external" };
}

/** The apps' folders: apps/<app>, or apps/<area>/<app> (one level down), with a package.json. */
function appDirs() {
  const dir = join(root, "apps");
  const hasPackage = (path) => existsSync(join(path, "package.json"));
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      const path = join(dir, entry.name);
      if (hasPackage(path)) {
        return [path];
      }
      return readdirSync(path, { withFileTypes: true })
        .filter((sub) => sub.isDirectory() && hasPackage(join(path, sub.name)))
        .map((sub) => join(path, sub.name));
    });
}

/** The apps, named after their package (@dafne/sales-api → sales-api), with their .env and port. */
function apps() {
  return appDirs()
    .map((appDir) => {
      const pkg = JSON.parse(readFileSync(join(appDir, "package.json"), "utf8"));
      const hasEnv = existsSync(join(appDir, ".env"));
      const env = readEnv(join(appDir, ".env"));
      const devPort = pkg.dafne?.dev?.port;
      const frontend = ["ts", "js", "mjs"].some((ext) => existsSync(join(appDir, `next.config.${ext}`)));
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
        name: pkg.name.replace(/^@dafne\//, ""),
        hasEnv,
        port,
        source,
        devHost: pkg.dafne?.dev?.host ?? null,
        database: env.DATABASE_URL ? maskPassword(env.DATABASE_URL) : null,
        backends: frontend ? backendUrls(env) : null,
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

// The frontends' backends, and the URLs that reach no app.
const unreached = [];
const frontends = appList.filter((app) => app.backends);
if (frontends.length > 0) {
  const backendRows = [["FRONTEND", "VARIABLE", "URL", "REACHES"]];
  for (const app of frontends) {
    if (app.backends.length === 0) {
      backendRows.push([app.name, "-", "-", "-"]);
    }
    for (const { key, url } of app.backends) {
      const target = targetOf(url, appList);
      if (target.problem) {
        unreached.push(`${app.name} ${key}=${url}: ${target.problem}`);
      }
      backendRows.push([app.name, key, url, target.app ?? `?? ${target.problem}`]);
    }
  }
  const backendWidths = backendRows[0].map((_, i) => Math.max(...backendRows.map((row) => row[i].length)));
  console.log("");
  for (const row of backendRows) {
    console.log(row.map((cell, i) => cell.padEnd(backendWidths[i])).join("  ").trimEnd());
  }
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
if (unreached.length > 0) {
  console.log("");
  console.log("Backend URLs that reach no app:");
  for (const line of unreached) {
    console.log(`  ${line}`);
  }
  process.exitCode = 1;
}
