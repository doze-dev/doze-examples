# Market

Market is a made-up online grocer: *groceries at your door within the hour*.
It is a monorepo of small services split by business domain, the shape most
real backends end up in, and it runs on your machine from one
[`doze.hcl`](doze.hcl): Postgres and Redis (Valkey) as containers, on the
engine that comes with doze and shared with [`shop`](../shop), and Kafka, S3, SQS and a mail catcher as native
processes. There is no Docker to install.

```
Requests

  browser ──► storefront ──► gateway ──┬──► identity          sessions
              (Vite /api      │        ├──► catalog ──► S3     products, search, images
               proxy)         │        ├──► orders ───► catalog (reserve stock)
                              ▼        ├──► recommendations ─► Redis, catalog
                           Redis       └──► fulfilment        receipts
                         (rate limits)

Events, on Kafka

  identity  ── users.signed-up ───►  notifications ──► Mailpit
  orders    ── orders.placed ─────►  payments (charges the card; Redis idempotency keys)
                                     recommendations (counts what is bought together)
                                     notifications
  payments  ── payments.settled ──►  orders (paid)
                                     fulfilment ──► SQS pick-lists ──► packed, S3 receipt,
                                                                       out for delivery
  payments  ── payments.failed ───►  orders (stock back on the shelf)
                                     notifications

Each service with data owns one Postgres schema and connects as its own role.
```

| | | Owns |
|---|---|---|
| [`services/identity`](services/identity) | Go | users, sign-in, sessions; publishes `users.signed-up` |
| [`services/catalog`](services/catalog) | Go | products, prices, stock, full-text search, photographs in S3 |
| [`services/orders`](services/orders) | Go | basket, checkout, order status; publishes `orders.placed` |
| [`services/payments`](services/payments) | Go | charges, refunds, a double-entry ledger; card numbers ending `0002` are declined |
| [`services/fulfilment`](services/fulfilment) | Python | pick lists on SQS, receipts in S3, hands orders to the driver |
| [`services/recommendations`](services/recommendations) | Python | "goes well with": co-purchase counts in Postgres, cached in Redis |
| [`services/notifications`](services/notifications) | TypeScript, bun | welcome, order and payment-failed emails |
| [`apps/gateway`](apps/gateway) | Go | the public `/api`: sessions, rate limits, routing |
| [`apps/storefront`](apps/storefront) | React, Vite, bun | the shop |
| [`platform`](platform) | Go library | config, logging, HTTP server, Postgres, Kafka, AWS, the event contracts, the migration runner |

**Languages.** Go for the core services and the gateway, Python for
fulfilment (an operations team's boto3 code) and recommendations (a data
team's), TypeScript for notifications and the storefront. That is how a
large organisation ends up: each team picks what it knows, and what holds
it together is the contracts, not a shared language. Kafka topics carry
JSON (`platform/events` is the reference), services talk HTTP, and doze.hcl
wires all three languages the same way.

## Run it

You need [doze](https://doze-dev.com), Go, bun, Python and uv. The
versions this repo is tested with are pinned in
[`../.prototools`](../.prototools); `proto install` sets them all up. The
Python services are uv projects; doze runs `uv sync` for you.

```sh
cd market
doze up                    # everything, in dependency order
doze task seed-catalog     # once: put ~30 products on the shelves
```

The first `doze up` pulls two images (about 170 MB), fetches two modules and
compiles each service, so give it a few minutes; after that it takes seconds.
Then open the shop at <http://storefront.market.doze:5173>.

If you have not run `doze dns-setup`, or you are sharing the machine with
another stack, run with names off and everything is on `127.0.0.1` instead:

```sh
doze up --var names=false  # then http://localhost:5173
```

`doze` on its own opens the app: every service, its state, logs and who is
holding it awake. `doze down` stops the lot.

## Things to try

The examples use `localhost`; with names on, use `<name>.market.doze` instead.

**Shop.** Create an account, add a few things, check out with the card that is
filled in. The order page follows it from *placed* to *paid*, *packed* and
*out for delivery*, then links the receipt. The photographs are public domain
([where each comes from](services/catalog/photos/SOURCES.md)): catalog puts each
in the bucket `product-images` the first time somebody looks at it. Check out again with
`4000 0000 0000 0002`: the payment is declined and the stock goes back on the
shelf.

**Or with curl**, through the gateway:

```sh
api=http://localhost:8000/api
curl -s "$api/products?q=sourd"
curl -s -X POST $api/users -d '{"name":"Ada","email":"ada@example.com","password":"correct horse"}'
curl -s -c jar -X POST $api/sessions -d '{"email":"ada@example.com","password":"correct horse"}'
curl -s -b jar -X PUT $api/basket/items/BK-SOU-1 -d '{"qty":2}'
curl -s -b jar -X POST $api/checkout -d '{"card_number":"4242 4242 4242 4242"}'
curl -s -b jar $api/orders
```

**The emails** land in Mailpit: open <http://localhost:8025>, or
`curl -s localhost:8025/api/v1/messages`.

**The events** are on Kafka, readable by any client:

```sh
kcat -b localhost:9092 -C -t orders.placed -e
```

**The receipt** is an object in S3, and the pick list went through SQS. The
AWS console opens with `doze open --console aws` (it is on port 4567), or use the AWS CLI:

```sh
export AWS_ACCESS_KEY_ID=x AWS_SECRET_ACCESS_KEY=x AWS_DEFAULT_REGION=us-east-1
aws --endpoint-url http://localhost:4566 s3 ls s3://receipts/receipts/
aws --endpoint-url http://localhost:4566 sqs list-queues
```

**Goes well with.** On a fresh stack recommendations has no history, so it
suggests from the same aisle. Place a couple of orders that share a product
and ask again: the products bought with it come first, counted, and the
basket page shows them.

```sh
curl -s localhost:8000/api/products/BK-SOU-1/recommendations
```

**The books balance.** payments keeps a double-entry ledger. Refund an order
(the Idempotency-Key makes a retry safe: send it twice, get one refund) and
look again:

```sh
curl -s localhost:8004/ledger
curl -s -X POST -H "Idempotency-Key: $(uuidgen)" localhost:8004/payments/<order id>/refund
```

**Each service owns its data.** The task `database` makes market's database
and runs [`postgres/roles.sql`](postgres/roles.sql) in it: a role and a schema
for each service. Connect as one service and you see its tables, and nobody
else's (`doze connect postgres` signs in as `postgres`, who sees them all, and
needs nothing installed):

```sh
psql "postgres://orders:orders@localhost:5432/market" -c '\dt'     # orders' five tables
psql "postgres://orders:orders@localhost:5432/market" -c 'select * from identity.users'
# ERROR:  permission denied for schema identity
```

**One Postgres, two projects.** The `postgres` and `redis` blocks say
`shared = true`, and so do shop's, so doze runs one `postgres-18` and one
`valkey-9` for both. Market keeps to the database `market` in Postgres and to
number 2 in Valkey; shop has `shop` and number 1. Roles belong to the whole
server, so no other project may use the names of market's five. The blocks must
be the same in both files, all but `url`. `doze reset postgres` is refused
here, because the data is not market's alone; `doze containers reset
postgres-18` empties it for every project, and each one's tasks run again (then
`doze task seed-catalog` puts the products back). For a Postgres of market's
own again, take `shared` out of the block: it starts empty and the tasks fill it.

**Edit and save.** The Go apps have `watch` set, so saving a `.go` file
restarts that service; Vite reloads the storefront on its own. Add a
migration under `services/*/migrations/` and the matching `migrate-*` task
runs before the service next starts.

**Leave it alone.** After two minutes with nothing connected, the storefront
and the gateway go to sleep, and then identity, which only the gateway uses;
the next request wakes them in order. The Kafka consumers (orders, payments,
fulfilment, recommendations, notifications) stay up, because no request would
ever wake them, and so does what they reference: an awake app holds its
dependencies, which is why catalog stays up for orders and recommendations.
The shared Postgres and Valkey sleep only when no project is connected.
`doze status` shows who holds what.

## How it is wired

Everything a service needs reaches it as an environment variable in
`doze.hcl`, written as a reference: `container.postgres.address`,
`module.kafka.address`, `app.catalog.url`, `service.mailpit.address`. Each
reference is also an edge, so doze starts things in the right order and can
draw the dependency map. Nothing in the code knows it is running under doze; in production the same
variables would point at the real thing.
