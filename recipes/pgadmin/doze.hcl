container "pgadmin" {
  image = "dpage/pgadmin4:9"
  port  = 80
  ready = http("/misc/ping")

  env = {
    # No login, as in the desktop program.
    PGADMIN_CONFIG_SERVER_MODE              = "False"
    PGADMIN_CONFIG_MASTER_PASSWORD_REQUIRED = "False"
    PGADMIN_DEFAULT_EMAIL                   = "app@example.com"
    PGADMIN_DEFAULT_PASSWORD                = "app"

    DB_HOST = container.db.host
    DB_PORT = container.db.port
  }

  # Tells pgAdmin of the database before its first start.
  entrypoint = ["/bin/sh", "-c", <<-EOT
    echo "$DB_HOST:$DB_PORT:*:app:app" > /tmp/pgpass
    chmod 600 /tmp/pgpass
    echo '{"Servers": {"1": {"Name": "db", "Group": "Servers",
      "Host": "'$DB_HOST'", "Port": '$DB_PORT',
      "MaintenanceDB": "app", "Username": "app",
      "ConnectionParameters": {"passfile": "/tmp/pgpass"}
    }}}' > /tmp/servers.json
    export PGADMIN_SERVER_JSON_FILE=/tmp/servers.json
    exec /entrypoint.sh
  EOT
  ]

  volume "data" {
    path = "/var/lib/pgadmin"
  }
}

container "db" {
  image = "postgres:18"
  port  = 5432
  ready = exec("pg_isready -h 127.0.0.1 -U app")
  url   = "postgres://app:app@$HOST:$PORT/app?sslmode=disable"

  env = {
    POSTGRES_USER     = "app"
    POSTGRES_PASSWORD = "app"
    POSTGRES_DB       = "app"
  }

  volume "data" {
    path = "/var/lib/postgresql"
  }
}
