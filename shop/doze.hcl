# shop — a small project with every kind of block.
#
# Four Go programs, two modules, a download and three containers, two of them
# shared with market, wired together by references. doze's own checks run against
# it: before you rename a block or change a port, look for what reads it there.
#
#   doze up                        from this directory
#   doze up --var names=false      everything on 127.0.0.1, without .doze names

stack = "shop"

variable "names" {
  type        = bool
  default     = true
  description = "Publish <service>.shop.doze names. Off binds everything on 127.0.0.1."
}

defaults {
  sleep = "2m"
  names = var.names
}

# ── modules ───────────────────────────────────────────────────────────────

module kafka "events" {
  version = 4
  port    = 9092

  topic "orders" {
    partitions = 3
  }
}

module aws "cloud" {
  port = 4566

  bucket "uploads" {}
  queue "orders" {}
}

# ── services and tasks ────────────────────────────────────────────────────

# Catches the mail that api sends for each order. A program from its maker's
# release page: fetched once, pinned in doze.lock, run from the archive. It sleeps
# when nothing is connected and nobody needs it. `console` is its web page; it is
# not at Mailpit's usual 8025, as market has that one.
service "mailpit" {
  download = {
    mac       = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-darwin-arm64.tar.gz"
    mac_intel = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-darwin-amd64.tar.gz"
    linux     = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-linux-amd64.tar.gz"
    linux_arm = "https://github.com/axllent/mailpit/releases/download/v1.21.8/mailpit-linux-arm64.tar.gz"
  }
  run     = "./mailpit --smtp $HOST:$PORT --listen 127.0.0.1:8026 --database $DATA/mail.db"
  port    = 1025
  console = "http://127.0.0.1:8026"
}

# The shared Postgres starts with nothing of shop's in it: this makes shop's
# user and database. It runs again when the container's data is new, after
# `doze containers reset postgres-18` for example, and is safe to run again.
task "database" {
  run    = "go run ./cmd/database"
  inputs = ["cmd/database/*.go"]
  env    = { ADMIN_URL = "postgres://postgres:postgres@${container.db.address}/postgres?sslmode=disable" }
}

# Makes the tables api works with. It runs before the app that lists it, when it
# has never succeeded or its inputs changed, and runs each .sql file once.
task "migrate" {
  run    = "go run ./cmd/migrate"
  inputs = ["migrations/*.sql", "cmd/migrate/*.go"]
  after  = [task.database]
  env    = { DATABASE_URL = container.db.url }
}

# Only when asked: `doze task seed`.
task "seed" {
  run    = "echo seeding the demo data"
  manual = true
  after  = [task.migrate]
}

# ── containers ────────────────────────────────────────────────────────────

# One Postgres and one Valkey for shop and market: with `shared = true` doze
# runs one container of each image, postgres-18 and valkey-9, for every project
# that asks for it. All but `url` must be the same in both files. What is inside
# is shared too, so shop keeps to a database of its own in each: the `url`.
#
# For a container of shop's own again, take `shared` out.
container "db" {
  image  = "postgres:18"
  shared = true
  port   = 5432
  env    = { POSTGRES_PASSWORD = "postgres" }

  # The image opens its port a moment before it takes a query.
  ready         = exec("pg_isready -h 127.0.0.1 -U postgres")
  ready_timeout = "3m"
  sleep         = "2m"

  volume "data" { path = "/var/lib/postgresql" }

  url = "postgres://shop:shop@$HOST:$PORT/shop?sslmode=disable"
}

container "cache" {
  image  = "valkey/valkey:9"
  shared = true
  port   = 6379

  ready         = exec("valkey-cli ping | grep -qE 'PONG|NOAUTH'")
  ready_timeout = "3m"
  sleep         = "2m"

  volume "data" { path = "/data" }

  url = "redis://$HOST:$PORT/1" # number 1 is shop's, 2 is market's
}

# A container of shop's own, which no program here uses. It is search.shop.doze
# (127.0.0.1:7700 without names), and the volume keeps its index when it sleeps
# and after `doze down`.
container "search" {
  image = "getmeili/meilisearch:v1.11"
  port  = 7700
  env   = { MEILI_ENV = "development", MEILI_NO_ANALYTICS = "true" }
  volume "data" { path = "/meili_data" }
}

# ── apps ──────────────────────────────────────────────────────────────────

app "api" {
  run  = "go run ./cmd/api"
  port = 8080

  env = {
    DATABASE_URL  = container.db.url
    CACHE_URL     = container.cache.url
    KAFKA_BROKERS = module.events.address
    SMTP_ADDR     = service.mailpit.address
  }

  ready         = http("/healthz")
  ready_timeout = "90s" # the first `go run` compiles the program

  after = [task.migrate]
}

app "worker" {
  run = "go run ./cmd/worker"

  env = {
    KAFKA_BROKERS = module.events.address
    AWS_ENDPOINT  = module.cloud.url
    ORDERS_QUEUE  = "orders"
    UPLOADS       = "uploads"
  }
}

app "web" {
  run  = "go run ./cmd/web"
  port = 8090

  env = {
    API_URL = "http://${app.api.address}"
  }

  ready         = http("/healthz")
  ready_timeout = "90s"
}

# A port that carries UDP: echo.shop.doze:9000 sends each datagram back. A
# UDP-only app is ready once it runs, and its first datagram wakes it.
app "echo" {
  run      = "go run ./cmd/echo"
  port     = 9000
  protocol = "udp"
}
