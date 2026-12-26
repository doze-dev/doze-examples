# Market — groceries at your door within the hour.
#
# Seven services in Go, Python and TypeScript, a gateway and a web shop, with
# their database, cache, topics, buckets and mailbox. README.md says what to try.
#
#   doze up                         from this directory
#   doze task seed-catalog          once, to stock the shelves
#   doze up --var names=false       everything on 127.0.0.1, without .doze names

stack = "market"

variable "names" {
  type        = bool
  default     = true
  description = "Publish <service>.market.doze names. Off binds everything on 127.0.0.1."
}

defaults {
  sleep = "2m"
  names = var.names

  # The first build of each Go service compiles it with its modules; later
  # builds are quick, and a start with nothing changed builds nothing.
  ready_timeout = "3m"
}

# ── backing services ──────────────────────────────────────────────────────

# One Postgres and one Valkey for market and shop: with `shared = true` doze
# runs one container of each image, postgres-18 and valkey-9, for every project
# that asks for it. All but `url` must be the same in both files. What is inside
# is shared too, so market keeps to a database of its own in each: the `url`.
#
# For a container of market's own again, take `shared` out.
#
# In the database market there is a role and a schema per service: each connects
# as itself and can only touch its own tables. The schema shares the role's name,
# so the default search_path finds it unqualified. The task "database" makes them.
container "postgres" {
  image  = "postgres:18"
  shared = true
  port   = 5432
  env    = { POSTGRES_PASSWORD = "postgres" }

  # The image opens its port a moment before it takes a query.
  ready         = exec("pg_isready -h 127.0.0.1 -U postgres")
  ready_timeout = "3m"
  sleep         = "2m"

  volume "data" { path = "/var/lib/postgresql" }

  url = "postgres://postgres:postgres@$HOST:$PORT/market?sslmode=disable"
}

# Valkey, the open-source fork of Redis: same protocol, so every Redis client
# works. Rate limits (gateway), idempotency keys (payments), cached
# suggestions (recommendations).
container "redis" {
  image  = "valkey/valkey:9"
  shared = true
  port   = 6379

  ready         = exec("valkey-cli ping | grep -qE 'PONG|NOAUTH'")
  ready_timeout = "3m"
  sleep         = "2m"

  volume "data" { path = "/data" }

  url = "redis://$HOST:$PORT/2" # number 2 is market's, 1 is shop's
}

# The topics are the contracts between services, so they are declared here
# rather than created by whichever client happens to write first.
module kafka "kafka" {
  version            = 4
  port               = 9092
  auto_create_topics = false

  topic "users.signed-up" { partitions = 3 }
  topic "orders.placed" { partitions = 3 }
  topic "payments.settled" { partitions = 3 }
  topic "payments.failed" { partitions = 3 }
}

# S3 and SQS behind one local endpoint. To look inside: doze open --console aws.
module aws "aws" {
  port = 4566

  bucket "product-images" {}
  bucket "receipts" { versioning = true }

  # A pick list that keeps failing goes to pick-lists-dlq after five tries
  # instead of blocking the warehouse.
  queue "pick-lists" {
    dlq          = "auto"
    max_receives = 5
  }
}

# Catches every email. A program from its maker's release page: fetched once,
# pinned in doze.lock, run from the archive. `console` is its web page.
service "mailpit" {
  download = {
    mac       = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-darwin-arm64.tar.gz"
    mac_intel = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-darwin-amd64.tar.gz"
    linux     = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-linux-amd64.tar.gz"
    linux_arm = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-linux-arm64.tar.gz"
  }
  run     = "./mailpit --smtp $HOST:$PORT --listen 127.0.0.1:8025 --database $DATA/mail.db"
  port    = 2525
  console = "http://127.0.0.1:8025"
}

# ── tasks ─────────────────────────────────────────────────────────────────

# The shared Postgres starts with nothing of market's in it: this makes the
# database, the roles and the schemas. It runs again when postgres/roles.sql
# changes and when the container's data is new, after `doze containers reset
# postgres-18` for example, and is safe to run again.
task "database" {
  run    = "go run ./platform/cmd/database market postgres/roles.sql"
  inputs = ["postgres/roles.sql"]
  env    = { ADMIN_URL = "postgres://postgres:postgres@${container.postgres.address}/postgres?sslmode=disable" }
}

# Each service migrates its own schema, as its own role, with the same small
# runner whatever language the service is in. A task runs before the app that
# lists it in `after`, and again only when its .sql files change.

task "migrate-identity" {
  run    = "go run ./platform/cmd/migrate services/identity/migrations"
  inputs = ["services/identity/migrations/*.sql"]
  after  = [task.database]
  env    = { DATABASE_URL = "postgres://identity:identity@${container.postgres.address}/market?sslmode=disable" }
}

task "migrate-catalog" {
  run    = "go run ./platform/cmd/migrate services/catalog/migrations"
  inputs = ["services/catalog/migrations/*.sql"]
  after  = [task.database]
  env    = { DATABASE_URL = "postgres://catalog:catalog@${container.postgres.address}/market?sslmode=disable" }
}

task "migrate-orders" {
  run    = "go run ./platform/cmd/migrate services/orders/migrations"
  inputs = ["services/orders/migrations/*.sql"]
  after  = [task.database]
  env    = { DATABASE_URL = "postgres://orders:orders@${container.postgres.address}/market?sslmode=disable" }
}

task "migrate-payments" {
  run    = "go run ./platform/cmd/migrate services/payments/migrations"
  inputs = ["services/payments/migrations/*.sql"]
  after  = [task.database]
  env    = { DATABASE_URL = "postgres://payments:payments@${container.postgres.address}/market?sslmode=disable" }
}

task "migrate-recommendations" {
  run    = "go run ./platform/cmd/migrate services/recommendations/migrations"
  inputs = ["services/recommendations/migrations/*.sql"]
  after  = [task.database]
  env    = { DATABASE_URL = "postgres://recommendations:recommendations@${container.postgres.address}/market?sslmode=disable" }
}

# Demo products. Only when asked: `doze task seed-catalog`.
task "seed-catalog" {
  run    = "go run ./platform/cmd/migrate services/catalog/seed"
  manual = true
  after  = [task.migrate-catalog]
  env    = { DATABASE_URL = "postgres://catalog:catalog@${container.postgres.address}/market?sslmode=disable" }
}

# Dependencies follow the lockfiles: installed again only when one changes.
task "install-notifications" {
  dir    = "services/notifications"
  run    = "bun install --frozen-lockfile"
  inputs = ["package.json", "bun.lock"]
}

task "install-fulfilment" {
  dir    = "services/fulfilment"
  run    = "uv sync --frozen"
  inputs = ["pyproject.toml", "uv.lock"]
}

task "install-recommendations" {
  dir    = "services/recommendations"
  run    = "uv sync --frozen"
  inputs = ["pyproject.toml", "uv.lock"]
}

task "install-storefront" {
  dir    = "apps/storefront"
  run    = "bun install --frozen-lockfile"
  inputs = ["package.json", "bun.lock"]
}

# Each Go program is built once into .doze/bin and run from there: no `go run`
# parent waiting beside it, and no compile check on every wake. A build runs
# again only when its sources change (or the program is gone), and the app's
# `watch` lists the same files, so an edit still rebuilds and restarts it.

task "build-identity" {
  run     = "go build -o .doze/bin/identity ./services/identity"
  inputs  = ["go.work", "services/identity/go.*", "services/identity/**/*.go", "platform/go.*", "platform/**/*.go"]
  outputs = [".doze/bin/identity"]
}

task "build-catalog" {
  run     = "go build -o .doze/bin/catalog ./services/catalog"
  inputs  = ["go.work", "services/catalog/go.*", "services/catalog/**/*.go", "services/catalog/photos/*.jpg", "platform/go.*", "platform/**/*.go"]
  outputs = [".doze/bin/catalog"]
}

task "build-orders" {
  run     = "go build -o .doze/bin/orders ./services/orders"
  inputs  = ["go.work", "services/orders/go.*", "services/orders/**/*.go", "platform/go.*", "platform/**/*.go"]
  outputs = [".doze/bin/orders"]
}

task "build-payments" {
  run     = "go build -o .doze/bin/payments ./services/payments"
  inputs  = ["go.work", "services/payments/go.*", "services/payments/**/*.go", "platform/go.*", "platform/**/*.go"]
  outputs = [".doze/bin/payments"]
}

task "build-gateway" {
  run     = "go build -o .doze/bin/gateway ./apps/gateway"
  inputs  = ["go.work", "apps/gateway/go.*", "apps/gateway/**/*.go", "platform/go.*", "platform/**/*.go"]
  outputs = [".doze/bin/gateway"]
}

# ── services, by domain ───────────────────────────────────────────────────

# Customers, sign-in and sessions. Publishes users.signed-up.
app "identity" {
  run   = ".doze/bin/identity"
  watch = ["go.work", "services/identity/go.*", "services/identity/**/*.go", "platform/go.*", "platform/**/*.go"]
  port  = 8001
  ready = http("/healthz")
  after = [task.migrate-identity, task.build-identity]

  env = {
    DATABASE_URL  = "postgres://identity:identity@${container.postgres.address}/market?sslmode=disable"
    KAFKA_BROKERS = module.kafka.address
  }
}

# Products, prices, stock and search; product images in S3.
app "catalog" {
  run   = ".doze/bin/catalog"
  watch = ["go.work", "services/catalog/go.*", "services/catalog/**/*.go", "services/catalog/photos/*.jpg", "platform/go.*", "platform/**/*.go"]
  port  = 8002
  ready = http("/healthz")
  after = [task.migrate-catalog, task.build-catalog]

  env = {
    DATABASE_URL     = "postgres://catalog:catalog@${container.postgres.address}/market?sslmode=disable"
    AWS_ENDPOINT_URL = module.aws.url
    AWS_REGION       = "us-east-1" # where the aws module makes the buckets
    IMAGES_BUCKET    = "product-images"
  }
}

# Basket, checkout and an order's life. Reserves stock with catalog,
# publishes orders.placed and follows payments.*.
app "orders" {
  run   = ".doze/bin/orders"
  watch = ["go.work", "services/orders/go.*", "services/orders/**/*.go", "platform/go.*", "platform/**/*.go"]
  port  = 8003
  ready = http("/healthz")
  after = [task.migrate-orders, task.build-orders]
  sleep = "never" # it consumes Kafka: no request would ever wake it

  env = {
    DATABASE_URL  = "postgres://orders:orders@${container.postgres.address}/market?sslmode=disable"
    KAFKA_BROKERS = module.kafka.address
    CATALOG_URL   = app.catalog.url
  }
}

# Charges, refunds and the ledger. Consumes orders.placed; a card ending
# 0002 is declined.
app "payments" {
  run   = ".doze/bin/payments"
  watch = ["go.work", "services/payments/go.*", "services/payments/**/*.go", "platform/go.*", "platform/**/*.go"]
  port  = 8004
  ready = http("/healthz")
  after = [task.migrate-payments, task.build-payments]
  sleep = "never"

  env = {
    DATABASE_URL  = "postgres://payments:payments@${container.postgres.address}/market?sslmode=disable"
    KAFKA_BROKERS = module.kafka.address
    REDIS_URL     = container.redis.url
  }
}

# Paid orders become pick lists on SQS; packed orders get a receipt in S3.
# Python, with boto3.
app "fulfilment" {
  dir   = "services/fulfilment"
  run   = ".venv/bin/python -m fulfilment"
  watch = ["fulfilment/*.py"]
  port  = 8005
  ready = http("/healthz")
  after = [task.install-fulfilment]
  sleep = "never"

  env = {
    KAFKA_BROKERS    = module.kafka.address
    AWS_ENDPOINT_URL = module.aws.url
    PICK_LISTS_QUEUE = "pick-lists"
    RECEIPTS_BUCKET  = "receipts"
    ORDERS_URL       = app.orders.url

    # boto3 takes its credentials from the environment; doze's AWS accepts any.
    # The region is the one the aws module creates the queue and buckets in
    # (doze's default, us-east-1): queues are regional, as on AWS.
    AWS_ACCESS_KEY_ID     = "market"
    AWS_SECRET_ACCESS_KEY = "market"
    AWS_DEFAULT_REGION    = "us-east-1"
  }
}

# "Goes well with": co-purchases counted from orders.placed, cached in Redis.
# Python, the way a data team would own it.
app "recommendations" {
  dir   = "services/recommendations"
  run   = ".venv/bin/python -m recommendations"
  watch = ["recommendations/*.py"]
  port  = 8006
  ready = http("/healthz")
  after = [task.migrate-recommendations, task.install-recommendations]
  sleep = "never"

  env = {
    DATABASE_URL  = "postgres://recommendations:recommendations@${container.postgres.address}/market?sslmode=disable"
    KAFKA_BROKERS = module.kafka.address
    REDIS_URL     = container.redis.url
    CATALOG_URL   = app.catalog.url
  }
}

# Email for sign-ups, orders and declined cards. TypeScript on bun, and a
# worker: no port, so it runs until stopped.
app "notifications" {
  dir   = "services/notifications"
  run   = "bun src/index.ts"
  ready = log("consuming")
  after = [task.install-notifications]

  env = {
    KAFKA_BROKERS = module.kafka.address
    SMTP_ADDR     = service.mailpit.address
    # Written out, not app.storefront.url: a link in an email is no reason to keep the shop awake.
    # It follows the variable, not the machine: without .doze names, start with --var names=false.
    STOREFRONT_URL = var.names ? "http://storefront.market.doze:5173" : "http://localhost:5173"
  }
}

# ── apps ──────────────────────────────────────────────────────────────────

# The public API. Checks sessions with identity, rate-limits in Redis and
# forwards /api/... to the service that owns the answer.
app "gateway" {
  run   = ".doze/bin/gateway"
  watch = ["go.work", "apps/gateway/go.*", "apps/gateway/**/*.go", "platform/go.*", "platform/**/*.go"]
  after = [task.build-gateway]
  port  = 8000
  ready = http("/healthz")

  env = {
    IDENTITY_URL        = app.identity.url
    CATALOG_URL         = app.catalog.url
    ORDERS_URL          = app.orders.url
    FULFILMENT_URL      = app.fulfilment.url
    RECOMMENDATIONS_URL = app.recommendations.url
    REDIS_URL           = container.redis.url
  }
}

# The web shop: Vite + React, proxying /api to the gateway.
app "storefront" {
  dir   = "apps/storefront"
  run   = "bun run dev"
  port  = 5173
  ready = http("/")
  after = [task.install-storefront]

  env = {
    GATEWAY_URL = app.gateway.url
  }
}
