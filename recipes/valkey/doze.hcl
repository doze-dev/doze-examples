container "cache" {
  image = "valkey/valkey:9"
  port  = 6379
  ready = exec("valkey-cli ping | grep -qE 'PONG|NOAUTH'")
  url   = "redis://$HOST:$PORT"

  volume "data" {
    path = "/data"
  }
}
