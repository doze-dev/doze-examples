---
title: Apache Kvrocks
line: Answers Redis commands and keeps its data on disk, for more of it than you want in memory.
category: caches and queues
homepage: https://kvrocks.apache.org/
docs: https://kvrocks.apache.org/docs/getting-started/
also: [redis, cache, store, rocksdb]
ports:
  6666: the store
login: none
goes_well_with: [redis-insight, valkey]
ways:
  - way: container
    connect:
      REDIS_URL: container.store.url
---
## Connect

A Redis client connects to it as to Redis. It covers most commands, not all: [the list of what it has](https://kvrocks.apache.org/docs/supported-commands/).

`doze connect store` opens a prompt.

## Good to know

- **Your data** is in the volume `data`, on disk from the moment it's written. Sleep doesn't touch it, and `doze reset store` deletes it.
- **Its port is 6666**, not Redis's 6379. `container.store.url` has it already.
- **It sleeps** when no client is connected, so it follows your app.
- **The version is written out in full**, because the project publishes no shorter tag.
