---
title: Redis
line: The store in memory that caches, sessions and many job queues are built on.
category: caches and queues
homepage: https://redis.io/
docs: https://redis.io/docs/latest/
also: [cache, session, rate limit, bullmq, sidekiq]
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

Every Redis client takes `REDIS_URL` as it is. The number after a `/` at its end is the database: `"${container.cache.url}/1"` keeps a second app's keys apart from the first one's.

`doze connect cache` opens a prompt, and `echo FLUSHALL | doze connect cache` empties it.

## Good to know

- **Your keys stay.** Redis writes them to the volume `data` when it goes to sleep and reads them when it wakes. A key whose time ran out in between is gone.
- **It sleeps** when no client is connected. Most apps keep a connection open for as long as they run, so it goes to sleep after your app does.
- **For a password or a memory limit**, give the block a `command`. [The guide has one to copy](https://doze-dev.com/docs/guides/caches-queues-search/#valkey-and-redis)
- **Its licence** has changed over the years. For work on your own computer that rarely matters; [Redis explains it](https://redis.io/legal/licenses/). [Valkey](https://doze-dev.com/recipes/valkey/) answers the same commands.
