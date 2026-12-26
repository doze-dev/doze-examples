---
title: Grafana with Prometheus
line: Prometheus collects the numbers your app reports, and Grafana draws them.
category: monitoring
homepage: https://grafana.com/oss/grafana/
docs: https://grafana.com/docs/grafana/latest/
also: [prometheus, metrics, dashboards, monitoring, otel, opentelemetry]
ports:
  3000: Grafana's web page
  9090: Prometheus, with a web page of its own
login: none, whoever opens it is an administrator
goes_well_with: [jaeger, postgres]
files: [prometheus.yml, datasource.yml]
ways:
  - way: container
    connect:
      OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: '"${container.prometheus.url}/api/v1/otlp/v1/metrics"'
      OTEL_EXPORTER_OTLP_METRICS_PROTOCOL: '"http/protobuf"'
    page:
      block: grafana
      at: container.grafana.url
---
## Connect

There are two ways to get your app's numbers into Prometheus.

**Your app sends them.** This is what the lines above are for. [OpenTelemetry](https://opentelemetry.io/docs/languages/) libraries read these variables and need no address in your code.

**Prometheus fetches them**, from a `/metrics` page of your app. Then leave the variables out, and write your app's name and port at the end of `prometheus.yml`. Every fetch counts as a visit, so your app stays awake for as long as Prometheus does.

## Page

Prometheus is already set up as the data source, so you can start with a new dashboard. **Drilldown** shows every number there is without building one.

## Good to know

- **Your dashboards and numbers stay**, each in a volume of its own. Prometheus keeps 15 days.
- **It only collects while it's awake.** With nobody looking at Grafana and nothing being sent, both go to sleep, and there's a gap in the lines for that time. For a line without gaps, write `sleep = "never"` in the block `prometheus`.
- **Grafana wakes Prometheus**, because its block reads Prometheus's address.
- **Prometheus reads its file when it starts.** After a change, run `doze restart prometheus`.
- **Port 3000** is also what many apps use. By name that's no trouble, as each has an address of its own. [Without names](https://doze-dev.com/docs/idea/names/#going-without-names), give Grafana another one with `host_port = 3001`.
