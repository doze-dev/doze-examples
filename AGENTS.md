# doze-examples: notes for agents and contributors

## What this repository is

Example stacks for doze: projects shaped like real ones, each run from one `doze.hcl` with `doze up`. They are what a
new user clones first, and what doze's own tests and measurements run against. Nothing here is a library or a product.

It is one of several repositories:

| Repository | What |
|---|---|
| doze-dev/doze | the platform (CLI, app, daemon, engine modules) and the module SDK |
| doze-dev/doze-broker | the kafka module, binary `doze-kafka` |
| doze-dev/doze-cloud | the aws module, binary `doze-aws` |
| doze-dev/doze-containers | the container engine |
| doze-dev/doze-examples | this one: the example stacks |
| doze-dev/doze-registry | signs module releases; `registry.doze-dev.com` |

In prose the products are doze, doze-cloud and doze-broker. Kafka, AWS and Docker are named only as what a product is
compatible with; modules and containers are parts of the platform.

## Layout

| Path | What |
|---|---|
| `market/` | an online grocer: the stack `market`, a monorepo of services split by domain |
| `market/doze.hcl` | modules `kafka`, `aws`; the shared containers `postgres` and `redis` (Valkey); the `mailpit` service; 16 tasks; nine apps |
| `market/postgres/roles.sql` | a role and a schema for each service, run by the task `database`; safe to run again |
| `market/services/` | Go: identity, catalog, orders, payments. Python: fulfilment, recommendations |
| `market/services/notifications` | TypeScript on bun: the emails |
| `market/apps/` | `gateway` (Go, the public `/api`) and `storefront` (React, Vite) |
| `market/platform/` | the Go library the Go services share, the event contracts, and the migration runner |
| `market/go.work` | the Go workspace: the gateway, the platform and the four Go services |
| `shop/` | the fixture stack `shop`: four Go programs (`cmd/api`, `cmd/worker`, `cmd/web`, `cmd/echo`) and the one that makes its database (`cmd/database`), in one Go module |
| `shop/doze.hcl` | the same two modules; the shared containers `db` (Postgres) and `cache` (Valkey), and `search` (Meilisearch); the `mailpit` service; three tasks; four apps (`echo` on UDP) |
| `post/doze.hcl` | the stack `post`: two containers (Mailpit, ntfy), no module |
| `recipes/<name>/` | a recipe: `doze.hcl` (and `installed/doze.hcl`), `recipe.md`, `try.ts`, and the picture of its web page |
| `recipes/runner/`, `recipes/tried.json` | what tries the recipes, and the last time each one passed |
| `*/doze.lock` | the module releases and downloads each stack is pinned to: committed |
| `.prototools` | the pinned versions of bun, Go, node, Python and uv (`proto install`) |

## Build and check

There is no CI and no test suite in this repository: the check is that the code still builds and the stack still
comes up. Run what applies to the files you changed.

```sh
proto install                                   # the toolchain in .prototools
cd shop && go vet ./...                         # the four shop programs
cd market && go vet ./apps/gateway/... ./platform/... ./services/catalog/... \
  ./services/identity/... ./services/orders/... ./services/payments/...
cd market/services/notifications && bun install --frozen-lockfile && bun run build   # tsc --noEmit
cd market/apps/storefront && bun install --frozen-lockfile && bun run build          # tsc --noEmit, vite build
cd market/services/fulfilment && uv sync --frozen && uv run --frozen ruff check      # and in recommendations
cd market && doze up && doze task seed-catalog  # the real check; `--var names=false` binds on 127.0.0.1
cd recipes && bun install --frozen-lockfile && bun run check   # nothing wrong or untried; starts nothing
cd recipes && bun run try <name> --engine <folder>             # tries one, with an engine of its own
cd shop && doze up                              # `--var domains=false` binds on 127.0.0.1
```

doze builds each Go service of Market itself (the `build-*` tasks write `market/.doze/bin/`), installs the TypeScript
and Python dependencies (the `install-*` tasks) and applies the SQL migrations (the `migrate-*` tasks).

## Rules that will fail a review

- Stacks live only here: no scratchpad stacks elsewhere. A stack made to try something, to reproduce a bug or to
  show a feature is a change to `market` or `shop`, a recipe, or a new folder here with its own `doze.hcl` and read-me.
- A recipe is published only if it passed its last try as it stands. After a change to its blocks or files, try it
  again and commit `tried.json`; one that can't be tried says why under `held`. A block two recipes share is the same,
  word for word, in both. `recipes/README.md` has the format. The website copies them (`bun run recipes` there).
- Built binaries are never committed. `market/.gitignore` covers `.doze/` (doze's data, logs, state and
  `.doze/bin/`), `node_modules/`, `dist/`, `.venv/` and what a bare `go build` writes in a program's folder. A new Go
  program in Market needs its line there.
- The lock files are committed and move with what they lock: `doze.lock`, `go.sum`, `bun.lock`, `uv.lock`. Installs
  are frozen (`bun install --frozen-lockfile`, `uv sync --frozen`), so a dependency change without its lock fails.
- The JavaScript tooling is bun: no npm, yarn or pnpm lock files. Python is here only as the language of two Market
  services (uv projects, linted by ruff); do not write repository tooling in Python.
- Nothing in an example's code knows it runs under doze. A program reads its addresses from environment variables,
  and `doze.hcl` sets them as references (`module.kafka.address`, `app.catalog.url`), which also give the start order.
- `shop` is a fixture: doze's own tests and measurements run against it. Before renaming its stack, a container or a
  module (`db`, `cache`, `events`, `cloud`), an app or a port, find what reads it in the other repositories.
- The Postgres 18 and the Valkey 9 of `market` and `shop` are one shared container each. Change a setting in both
  `doze.hcl` files in one commit (doze refuses the project that differs), and write out in the block what a stack's
  `defaults` would add (`sleep`, `ready_timeout`). A project keeps to its own database (`shop`, `market`), its own roles and
  its own Valkey number (shop 1, market 2); never `FLUSHALL`, nor anything else that reaches the whole server, in an app,
  a seed or a test.
- An example must work for someone who has only cloned it: no private hosts and no real credentials (the passwords
  in `doze.hcl` are local-only by design).
- Each service of Market owns one Postgres schema and connects as its own role (`market/postgres/roles.sql`: it
  runs again when it changes, so it must be safe to run on what is there); a service never reads another's
  tables. Events between services are JSON on topics, with `market/platform/events` as the reference.
- A change to what a stack does changes its read-me in the same pull request. British spelling in docs and UI text
  (fulfilment, organisation).
- Never `git stash` in a shared checkout (the stash is shared by every worktree); use a WIP commit. Commit subjects
  say what changed; the body says why.

## How a change lands

Open a pull request against `main`. There is no `ci` label, no merge queue and no required check here: `main` has no
branch protection or ruleset, and no workflow runs. So the checks above are yours to run before you ask for review,
and a pull request says which ones you ran. A maintainer merges it.

## Where to read more

- `README.md`: the examples, in one table.
- `market/README.md`: the services, the events between them, how to run Market, and things to try.
- `market/doze.hcl` and `shop/doze.hcl`: each is commented, and is the reference for its stack.
- `SECURITY.md`: how to report a vulnerability privately.
