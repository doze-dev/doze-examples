---
title: pgAdmin
line: Look into a Postgres database in your browser, change rows and write queries.
category: admin tools
homepage: https://www.pgadmin.org/
docs: https://www.pgadmin.org/docs/pgadmin4/latest/
also: [postgres, database tool, sql, gui]
ports:
  80: the web page
login: none
picture: pgAdmin with a query on a shop's products, and the rows it found.
goes_well_with: [postgres, redis-insight]
ways:
  - way: container
    connect:
      DATABASE_URL: container.db.url
    page:
      block: pgadmin
      at: container.pgadmin.url
---
## Page

Your database is there already, as **db** under Servers, and opens without a password. For a query, open its menu and choose **Query Tool**.

## Good to know

- **The block `db` is the [PostgreSQL recipe](https://doze-dev.com/recipes/postgres/)'s.** If you have it already, take only the block `pgadmin`. If yours has another name, user or password, change them in the block too.
- **Opening pgAdmin wakes your database**, since its block reads the database's address. While you have its page open, both stay awake.
- **What you save stays**, such as queries and settings. `doze reset pgadmin` forgets them and doesn't touch your database.
- **The list of servers is read once**, at the first start. After a change to it, run `doze reset pgadmin`, or change it on the page.
- **No login** is right for a page that only your computer can reach. Don't copy that part to a server.
