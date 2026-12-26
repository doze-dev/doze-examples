service "temporal" {
  port    = 7233
  console = "http://127.0.0.1:8233"

  run = <<-EOT
    temporal server start-dev --port $PORT --ui-port 8233 \
      --db-filename $DATA/temporal.db
  EOT
}
