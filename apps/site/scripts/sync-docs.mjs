#!/usr/bin/env node
/*
 * Copies docs/*.md (the single source) into src/content/docs, the
 * Starlight pages: the first "# Title" becomes the frontmatter title, the
 * "[← Index](README.md)" line goes (the sidebar replaces it), links between
 * docs point to the site's pages and links leaving docs/ to GitHub.
 * README.md becomes the home page. `--watch` copies again on every change.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, watch, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const docs = join(root, "../../docs");
const out = join(root, "src/content/docs");
const base = "/dafne/";
const repo = "https://github.com/dafnecrm/dafne";

const slugOf = (file) => (file === "README.md" ? "" : file.replace(/\.md$/, ""));

/** A link's target, rewritten for the site; anything else is left alone. */
function rewriteHref(href) {
  if (/^([a-z]+:|#|\/)/i.test(href)) {
    return href;
  }
  const [path, hash] = href.split("#");
  const anchor = hash === undefined ? "" : `#${hash}`;
  const resolved = posix.normalize(posix.join("docs", path));
  if (resolved.startsWith("docs/") && resolved.endsWith(".md") && !resolved.slice(5).includes("/")) {
    const slug = slugOf(resolved.slice(5));
    return `${base}${slug ? `${slug}/` : ""}${anchor}`;
  }
  return `${repo}/blob/main/${resolved}${anchor}`;
}

function convert(file, source) {
  const lines = source.split("\n");
  let title = slugOf(file) || "Dafne";
  let fenced = false;
  let titleFound = false;
  const body = [];
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
    }
    if (!fenced) {
      if (/^\[← Index\]\(README\.md\)\s*$/.test(line)) {
        continue;
      }
      const heading = !titleFound && line.match(/^# (.+)$/);
      if (heading) {
        title = heading[1].trim();
        titleFound = true;
        continue;
      }
      body.push(line.replace(/\]\(([^)\s]+)\)/g, (_, href) => `](${rewriteHref(href)})`));
    } else {
      body.push(line);
    }
  }
  const frontmatter = [
    "---",
    `title: ${JSON.stringify(title)}`,
    `editUrl: ${JSON.stringify(`${repo}/edit/main/docs/${file}`)}`,
    "---",
    "",
  ];
  return `${frontmatter.join("\n")}${body.join("\n").replace(/^\n+/, "")}`;
}

function sync() {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const files = readdirSync(docs).filter((f) => f.endsWith(".md"));
  for (const file of files) {
    const name = file === "README.md" ? "index.md" : file;
    writeFileSync(join(out, name), convert(file, readFileSync(join(docs, file), "utf8")));
  }
  console.log(`sync-docs: ${files.length} pages from docs/`);
}

if (!existsSync(docs)) {
  throw new Error(`No docs folder at ${docs}`);
}
sync();

if (process.argv.includes("--watch")) {
  let timer;
  watch(docs, () => {
    clearTimeout(timer);
    timer = setTimeout(sync, 100);
  });
}
