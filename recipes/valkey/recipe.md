---
title: Valkey
line: A fast store in memory for caches, sessions and small queues. It answers Redis commands.
category: caches and queues
homepage: https://valkey.io/
docs: https://valkey.io/docs/
also: [redis, cache, session, rate limit, bullmq, sidekiq]
ports:
  6379: the store
login: none
goes_well_with: [redis-insight, postgres]
ways:
  - way: container
    connect:
      REDIS_URL: container.cache.url
---
## Connect

`REDIS_URL` works with every Redis client, as Valkey speaks the same protocol. The number after a `/` at its end is the database: `"${container.cache.url}/1"` keeps a second app's keys apart from the first one's.

`doze connect cache` opens a prompt, and `echo FLUSHALL | doze connect cache` empties it.

## Good to know

- **Your keys stay.** Valkey writes them to the volume `data` when it goes to sleep and reads them when it wakes. A key whose time ran out in between is gone.
- **It sleeps** when no client is connected. Most apps keep a connection open for as long as they run, so it goes to sleep after your app does.
- **For a password or a memory limit**, give the block a `command`. [The guide has one to copy](https://doze-dev.com/docs/guides/caches-queues-search/#valkey-and-redis)
- **To use Redis itself**, take [its recipe](https://doze-dev.com/recipes/redis/). Your code doesn't change.
