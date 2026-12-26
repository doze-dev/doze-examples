---
title: MySQL
line: The relational database behind much of the web.
category: databases
homepage: https://www.mysql.com/
docs: https://dev.mysql.com/doc/refman/8.4/en/
also: [sql, mariadb]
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

`DATABASE_URL` is `mysql://app:app@…/app`. If your library wants the parts, there are `container.sql.host` and `container.sql.port`.

`doze connect sql` opens the database's own prompt, signed in.

## Good to know

- **The `ready` line signs in once at every start.** MySQL checks a password in a way that needs TLS the first time, and some drivers don't use TLS by themselves. After that first sign-in they aren't asked for it.
- **Does an error still say `caching_sha2_password` or “public key retrieval”?** [What each driver needs](https://doze-dev.com/docs/guides/databases/#mysql)
- **Your data** is in the volume `data`. It stays when MySQL sleeps and when the container is made again. `doze reset sql` deletes it.
- **The first start** sets up the user and the database, so it takes longer than the ones after it.
- **User, password and database are read once**, while the volume is empty. If you change them later, the database keeps the old ones. [What to do then](https://doze-dev.com/docs/guides/databases/#the-user-and-password-are-read-once)
- **It sleeps** once the last connection has closed, and the next one wakes it.
