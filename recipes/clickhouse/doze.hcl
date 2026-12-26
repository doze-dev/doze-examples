container "clickhouse" {
  image = "clickhouse/clickhouse-server:26.8"
  port  = 8123
  ready = http("/ping")
  url   = "http://app:app@$HOST:$PORT/app"

  env = {
    CLICKHOUSE_USER     = "app"
    CLICKHOUSE_PASSWORD = "app"
    CLICKHOUSE_DB       = "app"
  }

  # The port of ClickHouse's own protocol, for drivers that speak it.
  port "native" {
    port = 9000
    url  = "clickhouse://app:app@$HOST:$PORT/app"
  }

  volume "data" {
    path = "/var/lib/clickhouse"
  }
}
