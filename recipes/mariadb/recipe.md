---
title: MariaDB
line: A relational database that grew out of MySQL and speaks its protocol.
category: databases
homepage: https://mariadb.org/
docs: https://mariadb.com/docs/
also: [mysql, sql]
ports:
  3306: the database
login: app / app, on a database called app. For root, the password is app too
goes_well_with: [valkey, mailpit]
ways:
  - way: container
    connect:
      DATABASE_URL: container.sql.url
---
## Connect

The address begins with `mysql://`, as MariaDB speaks that protocol, and a MySQL library can use it. If yours wants the parts, there are `container.sql.host` and `container.sql.port`.

`doze connect sql` opens the database's own prompt, signed in.

## Good to know

- **Your data** is in the volume `data`. It stays when MariaDB sleeps and when the container is made again. `doze reset sql` deletes it.
- **The first start** sets up the user and the database, so it takes longer than the ones after it.
- **User, password and database are read once**, while the volume is empty. If you change them later, the database keeps the old ones. [What to do then](https://doze-dev.com/docs/guides/databases/#the-user-and-password-are-read-once)
- **It sleeps** once the last connection has closed, and the next one wakes it.
- **To fill it at the first start**, mount a folder of `.sql` files at `/docker-entrypoint-initdb.d`. [How that looks](https://doze-dev.com/docs/guides/databases/#several-databases-in-one-server)
