container "cache" {
  image = "redis:8"
  port  = 6379
  ready = exec("redis-cli ping | grep -qE 'PONG|NOAUTH'")
  url   = "redis://$HOST:$PORT"

  volume "data" {
    path = "/data"
  }
}
