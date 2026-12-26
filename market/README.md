# Market

A made-up online grocer. You can make an account, fill a basket, pay with a test card
and watch the order go out. Behind it are seven services in three languages, a gateway and a web shop, all started from
one [`doze.hcl`](doze.hcl). There is no cloud account, no real money, and no mail leaves your computer.

![Market's front page, with croissants, cinnamon buns and bagels on the first shelf](storefront.webp)

It shows how a project of this size fits in one file: databases, topics, queues, migrations, builds, and the order they
start in. It also shows what sleeps when you walk away, and what can't.

## Start it

You need doze, Go, bun, Node, Python and uv; [the front page](../README.md#start-one) says how to get them. If you haven't set
up doze's names, read [Without names](#without-names) first.

```sh
cd market
doze up
doze task seed-catalog
```

The first `doze up` takes a few minutes. It downloads two images, two modules and Mailpit, installs packages and
compiles the services. Later starts take seconds. The task fills the shelves with 31 products, and once is enough.

Open the shop at `http://storefront.market.doze`.

### Without names

If you haven't set up doze's [names](../README.md#names-or-ports), type this before `doze up`, in the same terminal:

```sh
export DOZE_VAR_names=false
```

The shop is then at `http://localhost:5173`. doze would find out by itself that names don't work here, but Market also
writes its address into emails, and this makes those links right. Set it in every terminal where you use `doze` on
Market. If Market is already running, set it and run `doze up` again.

## What runs

```text
 browser ─▶ storefront ─▶ gateway ─┬─▶ identity          accounts, sign-in
                                   ├─▶ catalog ─▶ S3     products, photographs
                                   ├─▶ orders            basket, checkout
                                   ├─▶ recommendations   "goes well with"
                                   └─▶ fulfilment        receipts

 through Kafka
   identity ── users.signed-up ───▶ notifications ─▶ Mailpit
   orders ──── orders.placed ─────▶ payments, recommendations, notifications
   payments ── payments.settled ──▶ orders, fulfilment ─▶ SQS ─▶ receipt in S3
   payments ── payments.failed ───▶ orders, notifications
```

| Name in `doze.hcl` | What it does | Written in | Port |
|---|---|---|---|
| `storefront` | The web shop | React, with Vite and bun | 5173 |
| `gateway` | The public `/api`: checks who you are, limits the rate, passes the request on | Go | 8000 |
| `identity` | Accounts and sessions | Go | 8001 |
| `catalog` | Products, prices, stock, search, photographs | Go | 8002 |
| `orders` | Basket, checkout, and where an order is | Go | 8003 |
| `payments` | Charges, refunds and the ledger. No real card is charged | Go | 8004 |
| `fulfilment` | Packs paid orders and writes receipts | Python | 8005 |
| `recommendations` | Counts what is bought together | Python | 8006 |
| `notifications` | Sends the emails | TypeScript, on bun | none |
| `postgres` | One database, `market`, with a schema for each service that keeps data | `postgres:18` | 5432 |
| `redis` | Rate limits, payments already made, cached suggestions. It runs Valkey, which speaks the Redis protocol | `valkey/valkey:9` | 6379 |
| `kafka` | Four topics | module | 9092 |
| `aws` | The buckets `product-images` and `receipts`, the queue `pick-lists` | module | 4566 |
| `mailpit` | Catches every email | download | 2525, and its web page 8025 |

With names, each is at `<name>.market.doze` and its port, such as `kafka.market.doze:9092`. In a browser or with `curl`
you can leave the port out. Without names, each is at `localhost` and its port. `doze status` prints the addresses.

## Buy something

1. Choose **Sign in**, then **New to Market? Create an account**. Any name and address will do, and a
   password of eight characters.
2. Put a few things in the basket and pay. The card is filled in.
3. Watch the order's page: *placed*, *paid*, *packed*, *out for delivery*. Then open the receipt.

To see what the order did:

| Look at | With |
|---|---|
| The emails | `http://mailpit.market.doze`, or `http://localhost:8025` |
| The messages | `doze open --console kafka` |
| The receipt and the queue | `doze open --console aws` |
| What each service printed | `doze logs`, or `doze logs payments` for one |

Now pay with `4000 0000 0000 0002`. That card is declined: the stock goes back on the shelf, and you get another email.

## See it sleep and wake

Close the shop's page and leave everything alone. After two minutes the storefront sleeps. Nobody needs the gateway
then, so it sleeps two minutes later, and `identity` two minutes after that. To watch:

```sh
doze status -w
```

Open the shop again and all three are back.

The rest stays up. `orders`, `payments`, `fulfilment`, `recommendations` and `notifications` wait for messages from
Kafka. Nobody connects to a program like that, so nothing could wake it. That is why four of them say `sleep = "never"`;
the fifth has no port, which means the same. Whatever they use stays up with them. `doze why catalog` tells you who is
holding `catalog` awake.

`doze sleep` puts everything to sleep at once, those too. Bring it all back with `doze wake`. Opening the shop wakes only
what the page needs: an order you place then stays at *placed*, as `payments` still sleeps.

## More to try

**Use the API.**

```sh
api=http://gateway.market.doze/api   # without names: http://localhost:8000/api
curl -s "$api/products?q=sourd"
curl -s -X POST $api/users -d '{"name":"Ada","email":"ada@example.com","password":"correct horse"}'
curl -s -c jar -X POST $api/sessions -d '{"email":"ada@example.com","password":"correct horse"}'
curl -s -b jar -X PUT $api/basket/items/BK-SOU-1 -d '{"qty":2}'
curl -s -b jar -X POST $api/checkout -d '{"card_number":"4242 4242 4242 4242"}'
curl -s -b jar $api/orders
```

The file `jar` holds the session. Delete it when you're done.

**Refund an order.** `payments` writes every charge and refund twice, as a debit and a credit, so the two sides always
have the same sum. The gateway has no route to this, so ask `payments` itself. `ORDER_ID` is the long id in the
address of the order's page, of an order that was paid.

```sh
payments=http://payments.market.doze   # without names: http://localhost:8004
curl -s $payments/ledger
curl -s -X POST -H "Idempotency-Key: refund-1" $payments/payments/ORDER_ID/refund
curl -s $payments/ledger
```

Send the refund again with the same key: you get the same answer, and no second refund.

**Teach it what goes together.** At first the basket suggests things from the same aisle. Order bread and butter
together once, put bread in the basket again, and butter comes first.

**Look in the database.** This opens `psql`, from the container if you don't have it. You are signed in as the server's
superuser; `set role` makes you one of the services.

```sh
doze connect postgres
```

```sql
set role orders;
\dt
select * from identity.users;
```

`orders` sees its own five tables. The last line is refused, because the customers belong to `identity`.

**Break something.** Run `doze off gateway`. The shop's page still opens, but it can't load the products.
`doze on gateway` puts it back.

## Change it

Save a `.go` file and doze builds that service again and restarts it, with the services that use it. If it doesn't
compile, those stop, and `doze status` marks them ✗. `doze logs` has the error. Correct it, then type `doze up`.

A change in `platform/` restarts all five Go programs. The Python services restart when you save, and Vite reloads the
web shop by itself. `notifications` needs `doze restart notifications`.

To change a table, add a file such as `services/orders/migrations/003_notes.sql`. The task `migrate-orders` runs it
and `orders` starts again.

A program gets every address from an environment variable, and `doze.hcl` fills those in by naming another block:

```hcl
env = {
  KAFKA_BROKERS = module.kafka.address
  CATALOG_URL   = app.catalog.url
}
```

That line also tells doze that Kafka and `catalog` come first. The services themselves don't know that they run under
doze.

| Folder | What is in it |
|---|---|
| [`apps/`](apps) | `gateway` and `storefront`: what faces the customer |
| [`services/`](services) | One folder for each service, with its `migrations/` |
| [`platform/`](platform) | What the Go services share: settings, logging, the HTTP server, clients, and the program that runs migrations |
| [`platform/events/`](platform/events/events.go) | The messages on Kafka. A change here needs the same change in the Python and TypeScript services that read them |
| [`postgres/roles.sql`](postgres/roles.sql) | A role and a schema for each service. It runs again when you change it, so it must do no harm the second time |
| `.doze/` | Made by doze: the compiled programs, and which tasks have run. Not in git |

## Stop it, or remove it

```sh
doze down
```

Everything of Market's stops, and its data stays for the next `doze up`. The shared Postgres and Valkey sleep once no
project is using them.

To delete the data as well:

1. Delete what is Market's alone, and stop:

   ```sh
   doze reset kafka aws mailpit
   doze down
   ```

2. Delete the file `doze.hcl` in `market`, but not the folder yet. Market no longer asks for Postgres and Valkey then.
3. Delete the two, *with everything in them*. doze asks whether to let Market go; answer `y`:

   ```sh
   doze containers rm -v postgres-18 valkey-9
   ```

   doze refuses this while another project uses them, even one that is stopped. It cannot see a project on a disk that
   is not connected right now, so connect yours first.
4. Delete the folder `market`. If you made backups with `doze backup`, they are in `~/.doze/backups/market`.

If another project does share them, leave out step 3 and take only Market's part out of Postgres. Do that before
`doze down`. After `doze connect postgres`, type:

```sql
\c postgres
drop database market with (force);
drop role identity, catalog, orders, payments, recommendations;
```

## A Postgres of its own

Take the line `shared = true` out of the block `postgres` and run `doze up`. doze asks first, because the new one starts
empty. The tasks fill it again, all but `seed-catalog`, which you run yourself. Then `doze reset postgres` works too;
for a shared one it is refused, as the data isn't Market's alone.
