service "mailpit" {
  run     = "mailpit --smtp $HOST:$PORT --listen 127.0.0.1:8025 --database $DATA/mail.db"
  port    = 1025
  console = "http://127.0.0.1:8025"
}
