import type { Env, Try } from "../runner/recipe.ts";

const prometheus = (env: Env) => new URL(env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT!).origin;

/** Points of one number, sent the way an OpenTelemetry library sends them. */
async function send(env: Env, name: string, labels: Record<string, string>, points: [number, number][]): Promise<void> {
  const attributes = Object.entries(labels).map(([key, stringValue]) => ({ key, value: { stringValue } }));
  const body = {
    resourceMetrics: [
      {
        resource: { attributes: [{ key: "service.name", value: { stringValue: "shop" } }] },
        scopeMetrics: [{ metrics: [{ name, gauge: { dataPoints: points.map(([ms, asDouble]) => ({ timeUnixNano: `${Math.round(ms)}000000`, asDouble, attributes })) } }] }],
      },
    ],
  };
  const r = await fetch(env.OTEL_EXPORTER_OTLP_METRICS_ENDPOINT!, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Prometheus answered ${r.status}: ${await r.text()}`);
}

const ask = async (at: string, path: string, init?: RequestInit) => {
  const r = await fetch(new URL(path, at), init);
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.json() as Promise<any>;
};

export default {
  version: async (env) => `Grafana ${(await ask(env.PAGE!, "/api/health")).version}, Prometheus ${(await ask(prometheus(env), "/api/v1/status/buildinfo")).data.version}`,
  write: async (env) => {
    await send(env, "baskets", { shop: "corner" }, [[Date.now(), 7]]);
    await ask(env.PAGE!, "/api/dashboards/db", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ dashboard: { uid: "kept", title: "Kept" } }) });
  },
  // Asked through Grafana, so that its way to Prometheus is tried too.
  read: async (env) => {
    const q = encodeURIComponent('last_over_time(baskets{shop="corner"}[1h])');
    const got = await ask(env.PAGE!, `/api/datasources/proxy/uid/prometheus/api/v1/query?query=${q}`);
    if (got.data.result[0]?.value[1] !== "7") throw new Error(`the number is not there: ${JSON.stringify(got)}`);
    await ask(env.PAGE!, "/api/dashboards/uid/kept");
  },
  page: "<title>Grafana</title>",
} satisfies Try;
