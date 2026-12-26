container "nats" {
  image   = "nats:2"
  port    = 4222
  command = ["-js", "-sd", "/data"]
  ready   = tcp()
  url     = "nats://$HOST:$PORT"

  volume "data" {
    path = "/data"
  }
}
