container "grafana" {
  image = "grafana/grafana:13.4"
  port  = 3000
  ready = http("/api/health")

  env = {
    # No login: whoever opens it is an administrator.
    GF_AUTH_ANONYMOUS_ENABLED  = "true"
    GF_AUTH_ANONYMOUS_ORG_ROLE = "Admin"
    PROMETHEUS_URL             = container.prometheus.url
  }

  mount {
    source    = "./datasource.yml"
    path      = "/etc/grafana/provisioning/datasources/doze.yml"
    read_only = true
  }

  volume "data" {
    path = "/var/lib/grafana"
  }
}

container "prometheus" {
  image = "prom/prometheus:v3"
  port  = 9090
  ready = http("/-/ready")

  command = [
    "--config.file=/etc/prometheus/prometheus.yml",
    "--storage.tsdb.path=/prometheus",
    "--web.enable-otlp-receiver",
  ]

  mount {
    source    = "./prometheus.yml"
    path      = "/etc/prometheus/prometheus.yml"
    read_only = true
  }

  volume "data" {
    path = "/prometheus"
  }
}
