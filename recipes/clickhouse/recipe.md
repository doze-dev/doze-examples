---
title: ClickHouse
line: A database for questions over very many rows, such as events, visits and logs.
category: databases
homepage: https://clickhouse.com/
docs: https://clickhouse.com/docs
also: [analytics, olap, sql, events]
ports:
  8123: HTTP, and a page to write queries
  9000: ClickHouse's own protocol
login: app / app, on a database called app
picture: ClickHouse's query page, with a shop's visits counted by page.
goes_well_with: [grafana, postgres]
ways:
  - way: container
    connect:
      CLICKHOUSE_URL: container.clickhouse.url
    page:
      block: clickhouse
      at: '"http://${container.clickhouse.address}/play"'
      path: /play
---
## Connect

`CLICKHOUSE_URL` is for libraries that speak HTTP, such as the official ones for JavaScript and Python. Those that speak ClickHouse's own protocol, such as the one for Go, take `container.clickhouse.ports.native.url`.

## Page

Write `app` for the user and the password at the top, then a query, and press Run.

## Good to know

- **Your data** is in the volume `data`. It stays when ClickHouse sleeps and when the container is made again. `doze reset clickhouse` deletes it.
- **It sleeps** when nobody is asking anything. The next query wakes it.
- **A user is needed.** Without one, this image lets nobody in from outside the container.
- **If your code uses only one of the ports**, you can leave the other out: the block `port "native"` may go.
