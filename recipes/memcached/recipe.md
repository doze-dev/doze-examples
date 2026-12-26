---
title: Memcached
line: A cache that lives in memory only, and does nothing else.
category: caches and queues
homepage: https://memcached.org/
docs: https://docs.memcached.org/
also: [cache]
ports:
  11211: the cache
login: none
goes_well_with: [postgres, mysql]
ways:
  - way: container
    connect:
      MEMCACHED_SERVERS: container.memcached.address
---
## Connect

Most libraries want the host and the port with nothing in front, and that's what `container.memcached.address` is. If yours wants `memcached://`, use `container.memcached.url`.

## Good to know

- **It never writes anything down**, so each sleep would empty it. That's why the block says `sleep = "never"`.
- **You may take that line out.** A cache is allowed to be empty, and your app should cope with it. Memcached then sleeps like everything else.
- **It takes up to 64 MB** for what you store. For more, add `command = ["memcached", "-m", "256"]`.
- **If you want your keys to survive**, [Valkey](https://doze-dev.com/recipes/valkey/) keeps them on disk while it sleeps.
