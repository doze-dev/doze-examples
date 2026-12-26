# Contributing

Bug reports are welcome as [issues](https://github.com/doze-dev/doze-examples/issues). The most useful ones say which
example, what you typed and what `doze doctor` prints, and have the lines around the error from `doze logs`. Problems
with doze itself belong in [its repository](https://github.com/doze-dev/doze/issues), and security problems go through
[SECURITY.md](SECURITY.md).

For a new example or a larger change, open an issue first, so nobody builds something we would have to turn down. A
database or tool on its own is a recipe: [recipes/README.md](recipes/README.md) says what is in one and how it is tried.
To write one, copy the folder of the recipe that is most like it.

## Set up

The versions of every language are in [`.prototools`](.prototools). `proto install` fetches them. Then start the example
you want to change, as its own page says.

Say you want to change how products are searched. That is `market/services/catalog/main.go`. With Market up, save the
file: doze builds `catalog` again and restarts it. `doze logs catalog` shows what it prints, and `doze logs` a compile
error. Try it in the shop, run the check for Market's Go code from the table below, and send it.

## Check

No CI runs here, so the checks are yours to run. Take those for what you changed, each from the top of the repository:

| Changed | Run |
|---|---|
| a `doze.hcl` | `doze lint` and `doze fmt --check`, in its folder |
| Shop | `cd shop && go vet ./...` |
| Market's Go code | `cd market`, then the command below |
| the web shop | `cd market/apps/storefront && bun install --frozen-lockfile && bun run build` |
| the emails | `cd market/services/notifications && bun install --frozen-lockfile && bun run build` |
| `fulfilment` or `recommendations` | `uv sync --frozen && uv run --frozen ruff check`, in its folder |
| a recipe | `cd recipes && bun install --frozen-lockfile && bun run check` |

```sh
go vet ./apps/gateway/... ./platform/... ./services/catalog/... ./services/identity/... ./services/orders/... ./services/payments/...
```

There are no tests, so try the example itself: start it with `doze up` and use the part you changed. For
Market that means placing an order and seeing it go out for delivery.

## What to keep to

- An example works for somebody who has only cloned it: no private servers, no real passwords or keys.
- The code doesn't know that it runs under doze. A program reads its addresses from environment variables, and
  `doze.hcl` sets them by naming other blocks, as in `module.kafka.address`.
- A service of Market keeps to its own schema in Postgres and never reads another's tables. Services talk over HTTP, or
  through the messages in [`platform/events`](market/platform/events/events.go).
- Commit the lock files (`doze.lock`, `go.sum`, `bun.lock`, `uv.lock`) with the change that moves them, and never a
  compiled program.
- JavaScript tools run with bun. Python is there as the language of two services, not for scripts.
- If you change what an example does, change its page in the same pull request.

## Send it

Fork the repository, make a branch, and open a pull request against `main`. Say which checks you ran and what you tried.
A maintainer merges it.

Write the commit's subject as an instruction ("Show when each step of an order happened") and give the reason in the
body.
