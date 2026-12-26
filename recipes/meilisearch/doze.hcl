container "meilisearch" {
  image = "getmeili/meilisearch:v1.60"
  port  = 7700
  ready = http("/health")

  volume "data" {
    path = "/meili_data"
  }
}
