container "redis-insight" {
  image = "redis/redisinsight:3.12"
  port  = 5540
  ready = http("/api/health/")

  env = {
    RI_REDIS_HOST  = container.cache.host
    RI_REDIS_PORT  = container.cache.port
    RI_REDIS_ALIAS = "cache"
  }

  volume "data" {
    path = "/data"
  }
}

container "cache" {
  image = "valkey/valkey:9"
  port  = 6379
  ready = exec("valkey-cli ping | grep -qE 'PONG|NOAUTH'")
  url   = "redis://$HOST:$PORT"

  volume "data" {
    path = "/data"
  }
}
