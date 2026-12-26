---
title: Redis Insight
line: Look at the keys in Redis or Valkey in your browser, change them and try commands.
category: admin tools
homepage: https://redis.io/insight/
docs: https://redis.io/docs/latest/develop/tools/insight/
also: [redis, valkey, gui, keys]
ports:
  5540: the web page
login: none
goes_well_with: [valkey, redis]
ways:
  - way: container
    connect:
      REDIS_URL: container.cache.url
    page:
      block: redis-insight
      at: container.redis-insight.url
---
## Page

The first time, it shows its terms and asks what it may send to its makers. After that you find your store in the list, as **cache**.

## Good to know

- **The block `cache` is the [Valkey recipe](https://doze-dev.com/recipes/valkey/)'s.** If you have it already, or the [Redis](https://doze-dev.com/recipes/redis/) one, take only the block `redis-insight`. If yours has another name, change it in the three lines of `env`.
- **Opening it wakes your store**, since its block reads the store's address. While you have its page open, both stay awake.
- **What you save stays** on the volume `data`. `doze reset redis-insight` forgets it and doesn't touch your keys.
