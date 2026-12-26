# doze examples

Projects shaped like the ones you work on, run with [doze](https://github.com/doze-dev/doze).
Clone one, `cd` in, `doze up`.

| Example | What it is |
|---|---|
| [`market/`](market/) | An online grocery service: a monorepo of services split by domain, in Go (identity, catalog, orders, payments), Python (fulfilment, recommendations) and TypeScript (notifications), with a gateway and a React storefront, on Postgres and Valkey in shared containers, and the Kafka and AWS modules. |
| [`shop/`](shop/) | The fixture stack doze's own tests and measurements run against: four Go programs (an API, a worker, a web front and a UDP echo) on Postgres and Valkey in shared containers, Meilisearch in one of its own, the Kafka and AWS modules, and Mailpit, wired together by references. |
| [`post/`](post/) | Mail and notifications for local development with no module at all: Mailpit and ntfy, two containers that sleep when idle. |
| [`recipes/`](recipes/) | One small `doze.hcl` for each database, queue and tool a project often needs, ready to copy. They are also on [doze-dev.com/recipes](https://doze-dev.com/recipes/). |

Market and Shop use one Postgres 18 and one Valkey 9 between them. Both write `shared = true` in those container blocks, so
doze runs one container of each (`postgres-18` and `valkey-9`) however many projects ask for it, and each project makes its
own database in them with its task `database`. The settings must be the same in both files. doze keeps nobody apart in a shared
container: `FLUSHALL` empties Valkey for both, and `doze containers reset postgres-18` empties Postgres. To have a container
of its own again, a project takes `shared` out of the block; it then starts empty, and the project's tasks fill it.

Tool versions for every example are pinned in `.prototools`; `proto install` sets them up.
