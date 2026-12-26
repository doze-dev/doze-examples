container "qdrant" {
  image = "qdrant/qdrant:v1"
  port  = 6333
  ready = http("/readyz")

  port "grpc" {
    port = 6334
  }

  volume "data" {
    path = "/qdrant/storage"
  }
}
