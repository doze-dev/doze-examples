# doze examples

Projects shaped like the ones you work on, run with [doze](https://github.com/doze-dev/doze).
Clone one, `cd` in, `doze up`.

| Example | What it is |
|---|---|
| [`market/`](market/) | An online grocery service: a monorepo of services split by domain, in Go (identity, catalog, orders, payments), Python (fulfilment, recommendations) and TypeScript (notifications), with a gateway and a React storefront, on Postgres, Valkey, Kafka and AWS. |
| [`shop/`](shop/) | The fixture stack doze's own tests and measurements run against: three Go programs (an API, a worker and a web front) on Postgres, Valkey, Kafka and AWS, with Mailpit and a Meilisearch container, wired together by references. |

Tool versions for every example are pinned in `.prototools`; `proto install` sets them up.
