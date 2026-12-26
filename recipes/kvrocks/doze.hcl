container "store" {
  image = "apache/kvrocks:2.17.0"
  port  = 6666
  ready = exec("redis-cli -p 6666 ping | grep -qE 'PONG|NOAUTH'")
  url   = "redis://$HOST:$PORT"

  volume "data" {
    path = "/var/lib/kvrocks"
  }
}
