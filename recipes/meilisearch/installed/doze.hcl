service "meilisearch" {
  run   = "meilisearch --http-addr $HOST:$PORT --db-path $DATA/db --no-analytics"
  port  = 7700
  ready = http("/health")
  url   = "http://$HOST:$PORT"
}
