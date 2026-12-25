# doze examples

Projects shaped like the ones you work on, run with [doze](https://github.com/doze-dev/doze).
Clone one, `cd` in, `doze up`.

| Example | What it is |
|---|---|
| [`market/`](market/) | An online grocery service: a monorepo of services split by domain, in Go (identity, catalog, orders, payments), Python (fulfilment, recommendations) and TypeScript (notifications), with a gateway and a React storefront, on Postgres and Valkey in containers, and the Kafka and AWS modules. |
| [`shop/`](shop/) | The fixture stack doze's own tests and measurements run against: four Go programs (an API, a worker, a web front and a UDP echo) on Postgres, Valkey and Meilisearch in containers, the Kafka and AWS modules, and Mailpit, wired together by references. |
| [`post/`](post/) | Mail and notifications for local development with no module at all: Mailpit and ntfy, two containers that sleep when idle. |

Tool versions for every example are pinned in `.prototools`; `proto install` sets them up.
