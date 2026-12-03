[← Index](README.md)

# CI and contributing

## Pull requests

`main` changes only through pull requests. The `affected` CI check is
required to merge.

Dafne is licensed under the [AGPL-3.0](../LICENSE) (`AGPL-3.0-only`): by
opening a pull request you agree that your contribution is released under
the same license.

## What CI runs

`.github/workflows/ci.yml`, on every pull request and push to `main`, in
one job, `affected` (the required check):

1. `pnpm nx sync:check` (project references in line with the
   `package.json` dependencies);
2. `pnpm boundaries` ([project boundaries](boundaries.md));
3. `nx affected -t lint typecheck test build`, with `--parallel=4`.

- The job installs with `pnpm install --frozen-lockfile`, so the lockfile
  must match the `package.json` files.
- `nx affected` runs only the projects touched by the PR and those that
  depend on them, from the project graph: a new app or lib needs no change
  to the workflow. It compares with the PR's base, or with `main`'s last
  green commit (`nrwl/nx-set-shas`).
- A new push to the same PR cancels the run still going.
- **A PR that changes only documentation** (`*.md`, `docs/`) skips the
  checks: the `affected` job still runs and passes, since `main` requires
  it.
- **One cache only**: the pnpm store, saved by the `affected` job on `main`
  (one per lockfile, older ones deleted); PRs only restore it. No Nx cache
  in CI, and no `cache:` on `setup-node` (it would save a ~300 MB store
  from every PR, fill the 10 GB Actions cache and get `main`'s store
  evicted, so installs would miss it). The shared setup is
  `.github/actions/setup`.

Run the same locally before pushing:

```sh
pnpm nx sync:check && pnpm boundaries && pnpm affected
```

A **pre-push hook** ([lefthook](https://lefthook.dev), `lefthook.yml`)
runs `nx affected -t typecheck test` against `origin/main` on every
`git push`, and stops the push when one fails. `pnpm install` installs it.
`git push --no-verify` skips it; CI stays the check `main` requires.

## Code owners

`.github/CODEOWNERS` assigns the reviewers of each folder (apps, backend
libs, frontend libs, CLI, CI and monorepo config). A change to
**`packages/contracts`** needs **both the backend and the frontend owners**,
since both sides depend on it.

## Rules of thumb

- New backend libs, apps, contracts and frontend libs come from the
  [`dafne` CLI](cli.md), not from hand-made folders or `@nx/nest`.
- After adding a dependency between workspace packages: `pnpm install` and
  `pnpm nx sync`.
- Shared versions go in the pnpm catalog.
- The frontend never imports a backend package (see
  [boundaries](boundaries.md)).
- Each project's `CLAUDE.md` holds its own rules: read it before changing
  the project.

## Changing the CLI

The generators copy real code: the backend and frontend resource templates
are copies of the `customers` resource, the app templates of `apps/sales-api`
and `apps/sales-web`, the frontend lib template of `packages/frontend/auth/auth`. When those patterns change, update the
templates in `packages/cli/templates`.

- `pnpm nx test @dafne/cli` runs each generator on a copy of
  `packages/cli/test/fixtures/project`. The fixtures are copies of the real
  files the wiring edits: refresh them when those files change.
- **Never generate into the real workspace to test.** To check the generated
  code end to end:
  1. copy the monorepo into a scratch folder (without `node_modules`,
     `.next`, `.git`, `dist`, `.env`, `.nx`, `out-tsc`) and run
     `pnpm install --offline`;
  2. there, run the generators (`pnpm dafne g backend-resource invoice --field … -y`,
     `g frontend-resource invoice`, `g backend-lib`, `g backend-app`,
     `g contract`, `g frontend-app`, `g frontend-lib`; after changing
     `remove` or `sync`, also `remove backend-db-column <resource>
     <column> -y` and `sync frontend-resource <resource> -y` on a
     generated resource), then `pnpm install --offline` and `npx nx sync`;
  3. `npx nx sync:check` must find nothing, and
     `npx nx run-many -t lint typecheck test build` must pass.

The CLI's internals are described in `packages/cli/CLAUDE.md`.

## See also

- [Build system (Nx)](nx.md)
- [Project boundaries](boundaries.md)
- [The `dafne` CLI](cli.md)
