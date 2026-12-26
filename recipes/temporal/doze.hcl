container "temporal" {
  image = "temporalio/temporal:1.11.0"
  port  = 7233
  ready = exec("temporal operator cluster health")
  url   = "grpc://$HOST:$PORT"

  command = [
    "server", "start-dev", "--ip", "0.0.0.0",
    "--db-filename", "/home/temporal/temporal.db",
  ]

  port "web" {
    port = 8233
  }

  volume "data" {
    path = "/home/temporal"
  }
}
