---
title: MongoDB
line: The document database, for data that comes as JSON.
category: databases
homepage: https://www.mongodb.com/
docs: https://www.mongodb.com/docs/manual/
also: [mongodb, nosql, documents, mongoose]
ports:
  27017: the database
login: none
goes_well_with: [valkey, mailpit]
ways:
  - way: container
    connect:
      MONGODB_URI: container.mongo.url
---
## Connect

Most libraries take the address as it is and let you choose the database in your code. Some want it in the address: `"${container.mongo.url}/shop"`.

`doze connect mongo` opens `mongosh`.

## Good to know

- **Transactions and change streams need a replica set**, and so does Prisma. One server can be a set of its own: [the block for that](https://doze-dev.com/docs/guides/databases/#mongodb).
- **There's no login**, which is fine for a database that only your computer can reach. [With a user and password](https://doze-dev.com/docs/guides/databases/#mongodb)
- **Your data** is in the volume `data`. It stays when MongoDB sleeps and when the container is made again. `doze reset mongo` deletes it.
- **It sleeps** once the last connection has closed. A MongoDB library keeps some open for as long as your app runs, so the app goes to sleep first.
