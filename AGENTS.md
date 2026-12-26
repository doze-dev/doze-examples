# doze-examples: rules for coding agents

Projects to run with doze. Read the page of the example you change ([Market](market/README.md), [Shop](shop/README.md),
[Post](post/README.md), [recipes](recipes/README.md)) and [CONTRIBUTING.md](CONTRIBUTING.md), which has the checks and
the rules for a change. This file has only what those leave out.

## The examples on this computer may be in use

- Never stop, restart, reset or edit a project that somebody is running, and never touch `~/.doze`. A second copy of
  Market or Shop is no way out: it has the same names and ports, and doze refuses it.
- `doze lint` and `doze fmt --check` start nothing. Give them a `DOZE_HOME` of your own.
- `bun run try` in `recipes/` is safe beside other projects: it has an engine and a data folder of its own.

## Where a change needs a second change

- **The blocks `postgres:18` and `valkey/valkey:9`** are in Market and in Shop, shared. Everything but `url` has to be
  the same in both files, or doze stops and asks. Write `sleep` and `ready_timeout` out in the block, because each
  file's `defaults` differ.
- **What is in them** is shared too. Market has the database `market` and Valkey's number 2, Shop has `shop` and
  number 1. Never `FLUSHALL`, in an app, a task or a check. Roles belong to the whole server, so a new one needs a name no
  other project has.
- **`market/postgres/roles.sql`** runs again on a database that is in use. It has to be safe there.
- **An event in `market/platform/events`** is written out again in `services/notifications/src/events.ts` and read by
  name in the two Python services.
- **A new Go program in Market** needs its folder in `go.work`, a `build-…` task with the same files as the app's
  `watch`, and a line in `market/.gitignore`.
- **Shop's names and ports**: doze's own checks connect to them. Before you rename a block or change a port, look for it
  in doze's `tools/reach`.
- **A recipe's block, or a file it mounts**, needs a new `bun run try` and the new `tried.json`, even for a changed
  comment in it. A block that two recipes have must be the same, word for word. The website copies the recipes: run
  `bun run recipes` there afterwards.

## Words

The products are doze, doze-cloud, doze-broker and doze-containers. Kafka, AWS and Docker are named only as what a
product is compatible with. British spelling in docs and in what a program shows.

## Git

- Never `git stash`: every worktree of a clone shares one stash. Commit work in progress instead.
- No CI runs and `main` is not protected, so nothing stops a bad push. Always go through a pull request, and leave the
  merge to a maintainer.
