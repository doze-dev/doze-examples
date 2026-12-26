---
title: Jaeger
line: Shows where the time goes in a request, through every program it passes.
category: monitoring
homepage: https://www.jaegertracing.io/
docs: https://www.jaegertracing.io/docs/latest/
also: [traces, tracing, opentelemetry, otel, spans]
ports:
  4318: where your programs send traces, over HTTP
  4317: the same, over gRPC
  16686: the web page
login: none
picture: Jaeger with one checkout request, and the time each of the shop's programs took for its part.
goes_well_with: [grafana, postgres]
files: [jaeger.yml]
ways:
  - way: container
    connect:
      OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: '"${container.jaeger.url}/v1/traces"'
      OTEL_SERVICE_NAME: '"api"'
    page:
      block: jaeger
      at: container.jaeger.ports.web.url
---
## Connect

[OpenTelemetry](https://opentelemetry.io/docs/languages/) libraries read both variables. The name is how you find the program again on the page, so give each app its own.

If your library speaks gRPC only, use `container.jaeger.ports.grpc.url`.

## Page

Choose a service, press **Find Traces**, and open one. Each bar is a step, and its length is the time it took.

## Good to know

- **Your traces stay for two days**, on the volume `data`. Change `ttl` in `jaeger.yml` for longer. `doze reset jaeger` deletes them.
- **It sleeps** when no program sends anything and nobody has its page open. The next trace wakes it. An OpenTelemetry library sends in batches, so nothing is lost while Jaeger starts.
- **`user = "0"`** lets it write to the volume. The image would otherwise run as a user who can't.
- **The version is written out in full**, because the project publishes no shorter tag.
