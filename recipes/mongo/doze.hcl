container "mongo" {
  image = "mongo:8.0"
  port  = 27017
  ready = tcp()
  url   = "mongodb://$HOST:$PORT"

  volume "data" {
    path = "/data/db"
  }
}
