# Shop

A small shop that sells a mug, a night cap and bed socks. It is four Go programs of a page or two each, and just enough
of a project to use every kind of block in a [`doze.hcl`](doze.hcl): containers, modules, a download, tasks and apps.

doze's own checks run against it, so it stays small, and names and ports don't change without a reason. If you want
something to click through, start with [Market](../market/README.md).

## Start it

You need doze and Go; [the front page](../README.md#start-one) says how to get them.

```sh
cd shop
doze up
```

The first start takes a few minutes: it downloads three images, two modules and Mailpit, and compiles the programs.

Then open `http://web.shop.doze`. If you haven't set up [doze's names](../README.md#names-or-ports), it's at
`http://localhost:8090`. doze sees which of the two works on your computer. To do without names although you have them,
use `doze up --var names=false`.

## What runs

```text
 browser ─▶ web ─▶ api ─┬─▶ db       products, orders
                        ├─▶ cache    counts how often the list was read
                        ├─▶ mailpit  an email for each order
                        └─▶ events   topic "orders"
                                        │
                                        ▼
                                      worker ─▶ cloud    queue "orders", bucket "uploads"
```

| Name in `doze.hcl` | What it is | Port |
|---|---|---|
| `web` | One page with the products, which it asks `api` for | 8090 |
| `api` | Reads and writes the database, counts in the cache, sends each order to Kafka and mails it to the shop | 8080 |
| `worker` | For each order, puts a message on the queue and a receipt in the bucket | none |
| `echo` | Sends every UDP packet back. No other part uses it | 9000, UDP |
| `db` | Postgres 18, [shared with Market](../README.md#two-at-once) | 5432 |
| `cache` | Valkey 9, shared with Market | 6379 |
| `search` | Meilisearch. No program uses it: it shows a container of the project's own | 7700 |
| `events` | The Kafka module | 9092 |
| `cloud` | The AWS module | 4566 |
| `mailpit` | Catches the email that `api` sends for each order. Nothing leaves your computer | 1025, and its web page 8026 |

With names, each is at `<name>.shop.doze` and its port. In a browser or with `curl` you can leave the port out. Without
names, each is at `localhost` and its port. `doze status` prints the addresses.

## Try it

Order a mug:

```sh
api=http://api.shop.doze   # without names: http://localhost:8080
curl -s $api/products
curl -s -X POST $api/orders -d '{"product_id":"mug"}'
doze logs worker
```

The worker's log says that it picked the order up, and where the receipt is. The email about it is at
`http://mailpit.shop.doze`, or `http://localhost:8026` without names. To see the queue and the bucket, run
`doze open --console cloud`. The commands go by the names in the file, and the AWS module is called `cloud` here.

Send a UDP packet and get it back (`echo.shop.doze` with names, `127.0.0.1` without):

```sh
echo hello | nc -u -w1 echo.shop.doze 9000
```

See what a crash looks like: the program stops at once if `SHOP_FAIL` is set. Add `SHOP_FAIL = "1"` to the `env` of
`api`, run `doze up`, and then `doze why api` and `doze logs api`. Take the line out again afterwards.

## See it sleep and wake

Close the page and wait. `web` sleeps after two minutes, `api` two minutes later, and then `mailpit`, and `db` and
`cache` if no other project uses them. `search` and `echo` go by themselves, as nothing holds them. Watch with
`doze status -w`, and open the page to bring back `web` and what it needs.

`worker` stays up. It waits for messages, and nobody connects to it, so nothing could wake it. `events` and `cloud` stay
up because it uses them. `doze off worker` stops it, and then they can sleep too.

## Change it

| Folder | What is in it |
|---|---|
| `cmd/api`, `cmd/web`, `cmd/worker`, `cmd/echo` | The four programs, one file each |
| `cmd/database` | Makes the user and the database `shop` in the shared Postgres. The task `database` runs it |
| `migrations/`, `cmd/migrate` | The tables and the three products, and the program that runs each file once. The task `migrate` starts it before `api`, and again when you add a file |

After a change to a program, run `doze restart api`, or whichever it was. Nothing here has `watch`; Market shows that.
The task `seed` only prints a line, to show a task that runs when you ask for it: `doze task seed`.

## Stop it, or remove it

```sh
doze down
```

The data stays. To delete it too, before you delete the folder:

```sh
doze reset search events cloud mailpit
doze down
```

Shop's part of the shared Postgres and Valkey is still there.
[Market's page](../market/README.md#stop-it-or-remove-it) says how to remove those two containers, once no other
project uses them. Do it before you delete the folder `shop`: delete its `doze.hcl` first, as there.
