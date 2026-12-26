container "rabbitmq" {
  image = "rabbitmq:4-management"
  port  = 5672
  ready = tcp()
  url   = "amqp://app:app@$HOST:$PORT"

  port "web" {
    port = 15672
  }

  env = {
    RABBITMQ_NODENAME     = "rabbit@localhost"
    RABBITMQ_DEFAULT_USER = "app"
    RABBITMQ_DEFAULT_PASS = "app"
  }

  volume "data" {
    path = "/var/lib/rabbitmq"
  }
}
