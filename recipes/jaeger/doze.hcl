container "jaeger" {
  image   = "jaegertracing/jaeger:2.23.0"
  port    = 4318
  ready   = tcp()
  command = ["--config", "/etc/jaeger/config.yml"]
  user    = "0"

  port "web" {
    port = 16686
  }

  port "grpc" {
    port = 4317
  }

  mount {
    source    = "./jaeger.yml"
    path      = "/etc/jaeger/config.yml"
    read_only = true
  }

  volume "data" {
    path = "/badger"
  }
}
