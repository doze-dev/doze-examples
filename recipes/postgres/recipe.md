---
title: PostgreSQL
line: The relational database, for tables, relations and SQL.
category: databases
homepage: https://www.postgresql.org/
docs: https://www.postgresql.org/docs/18/
also: [postgres, sql, pgvector, postgis]
ports:
  5432: the database
login: app / app, on a database called app
goes_well_with: [pgadmin, valkey]
ways:
  - way: container
    connect:
      DATABASE_URL: container.db.url
---
## Connect

`DATABASE_URL` is `postgres://app:app@…/app`, which nearly every Postgres library takes as it is. If yours wants the parts, `container.db.host` and `container.db.port` are there too.

For a look inside, `doze connect db` opens `psql`, signed in. It uses the one in the container when you haven't got it.

## Good to know

- **Your data** is in the volume `data`. It stays when Postgres sleeps, after `doze down`, and when the container is made again. `doze reset db` deletes it.
- **The first start** creates the user and the database. For that, the image runs a small server first, one with no network address, and then starts the real one. `ready` asks over `127.0.0.1`, where only the real one answers, so your app isn't let in halfway.
- **User, password and database are read once**, while the volume is empty. If you change them later, the database keeps the old ones. [What to do then](https://doze-dev.com/docs/guides/databases/#the-user-and-password-are-read-once)
- **It sleeps** two minutes after the last connection has closed, and the next connection wakes it. A database tool left open keeps it awake.
- **With Postgres 17 or older** the volume's path is `/var/lib/postgresql/data`.
- **For extensions**, change the image and leave the rest of the block as it is. `pgvector/pgvector:pg18` has vectors, `timescale/timescaledb:latest-pg18` time series, and `postgis/postgis:18-3.6` maps. Then run `CREATE EXTENSION vector;`, or `timescaledb`, or `postgis`. The volume's path is the same, as they are Postgres 18 too.
- **The PostGIS image** is made for Intel and AMD processors only. On a Mac with Apple silicon, add `platform = "linux/amd64"` to the block. It then runs through Apple's Rosetta, which [you install once](https://doze-dev.com/docs/containers/run-and-build/#images-for-another-processor).
