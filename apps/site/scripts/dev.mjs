#!/usr/bin/env node
/*
 * `pnpm dev`: copies docs/ (and again on every change, scripts/sync-docs.mjs
 * --watch) and runs `astro dev`, at http://localhost:4321/dafne/.
 */
import { spawn } from "node:child_process";

const children = [
  spawn(process.execPath, ["scripts/sync-docs.mjs", "--watch"], { stdio: "inherit" }),
  spawn("pnpm", ["exec", "astro", "dev"], { stdio: "inherit" }),
];
const stop = () => {
  for (const child of children) {
    child.kill();
  }
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
for (const child of children) {
  child.on("exit", (code) => {
    stop();
    process.exitCode = code ?? 0;
  });
}
