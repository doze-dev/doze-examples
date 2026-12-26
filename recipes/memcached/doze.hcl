container "memcached" {
  image = "memcached:1.6"
  port  = 11211
  ready = tcp()
  url   = "memcached://$HOST:$PORT"
  sleep = "never"
}
