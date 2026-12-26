# doze examples

Projects to run with [doze](https://github.com/doze-dev/doze), which starts everything a project needs from one file,
`doze.hcl`, and puts to sleep what nobody is using.

That file is made of blocks: an `app` is a program of yours, a `container` runs an image, and a `module` is one of the
two things doze brings itself, a Kafka-compatible broker and the AWS APIs.

| Folder | What it is | Begin here if |
|---|---|---|
| [`market/`](market/) | An online grocer: nine programs in Go, Python and TypeScript, with Postgres, Valkey, a Kafka broker, S3, SQS and email | you want to see what doze does for a real project |
| [`shop/`](shop/) | A smaller shop: four Go programs, on much the same services. doze's own checks run against it | you want to read a whole project in ten minutes |
| [`recipes/`](recipes/) | A short `doze.hcl` for each of 25 databases, queues and tools | you have a project and need one more thing in it |
| [`post/`](post/) | Two containers, a mailbox and a notification server, and no code | you want the smallest file that does something, with no languages to install |

## Start one

You need doze: the [download page](https://doze-dev.com/download/) has it, and
[Install](https://doze-dev.com/docs/start/install/) says how it is set up. Every example but some recipes uses
containers, so you need a Mac with Apple silicon and macOS 26 or later, or Linux, on Intel, AMD or Arm. You don't need
Docker.

Market and Shop are source code, so they need their languages too. The versions are in [`.prototools`](.prototools), a
file for [proto](https://moonrepo.dev/proto), which installs them all:

```sh
git clone https://github.com/doze-dev/doze-examples
cd doze-examples
proto install
```

Without proto, install Go, [bun](https://bun.sh), Node, Python and [uv](https://docs.astral.sh/uv/) yourself. Shop needs
only Go.

Then start Market:

```sh
cd market
doze up
doze task seed-catalog
```

The first start takes a few minutes, as it downloads and compiles. Open `http://storefront.market.doze`.
[Market's page](market/README.md) goes on from there.

### Names or ports

Addresses that end in `.doze` are doze's *names*. They need a
[one-time set-up](https://doze-dev.com/docs/idea/names/#the-one-time-set-up): `doze doctor --fix`, with one password. If you skip
it, everything still runs, at `localhost` and a port, and the shop is at `http://localhost:5173`. For Market, read
[Without names](market/README.md#without-names) before you start it.

`doze` alone opens the app, which shows every part of the project. `doze down` stops it, and its data stays.

## Two at once

Market and Shop can run side by side if names are set up on your computer. Each part then has an address of its own.
Without names everything is on `127.0.0.1`, where both want the ports 9092 and 4566, so run one at a time.

They also use the same Postgres and the same Valkey. Both files say `shared = true` in those blocks, so doze runs one
container of each, called `postgres-18` and `valkey-9`, for every project that asks. Each project keeps to a database of
its own in there. doze doesn't keep them apart: `FLUSHALL` in Valkey empties it for both. See
[Sharing between projects](https://doze-dev.com/docs/idea/sharing/).

## Change one

[CONTRIBUTING.md](CONTRIBUTING.md) says how to check a change and send it.

## Licence

Apache License 2.0: see [`LICENSE`](LICENSE). The photographs in Market are in the public domain or CC0;
[SOURCES.md](market/services/catalog/photos/SOURCES.md) says where each is from.
