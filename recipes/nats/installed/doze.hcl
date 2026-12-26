service "nats" {
  run  = "nats-server -a $HOST -p $PORT -js -sd $DATA"
  port = 4222
  url  = "nats://$HOST:$PORT"
}
