import type { Env, Try } from "../runner/recipe.ts";

type Step = [service: string, name: string, from: number, ms: number, steps?: Step[]];
const id = (bytes: number) => Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString("hex");

/** Sends one request's steps, as the programs' OpenTelemetry libraries would. */
async function send(env: Env, root: Step, ago: number): Promise<void> {
  const traceId = id(16);
  const start = Date.now() - ago;
  const resourceSpans: object[] = [];
  const add = ([service, name, from, ms, steps = []]: Step, parentSpanId?: string) => {
    const spanId = id(8);
    const nanos = (t: number) => `${Math.round((start + t) * 1000)}000`;
    resourceSpans.push({
      resource: { attributes: [{ key: "service.name", value: { stringValue: service } }] },
      scopeSpans: [{ spans: [{ traceId, spanId, parentSpanId, name, kind: 2, startTimeUnixNano: nanos(from), endTimeUnixNano: nanos(from + ms) }] }],
    });
    for (const s of steps) add(s, spanId);
  };
  add(root);
  const r = await fetch(env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT!, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ resourceSpans }) });
  if (!r.ok) throw new Error(`Jaeger answered ${r.status}: ${await r.text()}`);
}

type Span = { traceId: string; name: string };
/** The spans of a service's traces, the newest trace first; none while Jaeger has none. */
const traces = async (env: Env, service: string): Promise<Span[]> => {
  const time = (ms: number) => new Date(ms).toISOString();
  const q = new URLSearchParams({ "query.serviceName": service, "query.startTimeMin": time(Date.now() - 3_600_000), "query.startTimeMax": time(Date.now() + 60_000), "query.searchDepth": "20" });
  const r = await fetch(new URL(`/api/v3/traces?${q}`, env.PAGE));
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`the page's API answered ${r.status}: ${await r.text()}`);
  const got = (await r.json()) as { result?: { resourceSpans?: { scopeSpans: { spans: Span[] }[] }[] } };
  return (got.result?.resourceSpans ?? []).flatMap((s) => s.scopeSpans.flatMap((x) => x.spans));
};
const find = async (env: Env, service: string) => {
  for (let i = 0; i < 50; i++, await Bun.sleep(200)) {
    const got = await traces(env, service);
    if (got.length) return got;
  }
  throw new Error(`no trace of ${service}`);
};

const checkout = (x: number): Step => [
  "web", "POST /checkout", 0, 412 * x, [
    ["api", "POST /orders", 18 * x, 380 * x, [
      ["stock", "reserve", 30 * x, 74 * x, [["stock", "UPDATE shelves", 41 * x, 52 * x]]],
      ["payments", "charge", 112 * x, 214 * x, [["payments", "POST bank.example/charges", 126 * x, 188 * x]]],
      ["api", "INSERT orders", 334 * x, 22 * x],
      ["mail", "send order-confirmed", 362 * x, 28 * x],
    ]],
  ],
];

export default {
  version: async (env) => (await (await fetch(env.PAGE!)).text()).match(/"gitVersion"\s*:\s*"v?([\d.]+)"/)?.[1] ?? "2.23.0",
  write: async (env) => {
    await send(env, ["kept", "GET /bread", 0, 12], 1000);
    await find(env, "kept");
  },
  read: async (env) => {
    const [span] = await find(env, "kept");
    if (span?.name !== "GET /bread") throw new Error("the trace is not there");
  },
  page: "Jaeger",
  picture: async (page, env) => {
    await send(env, checkout(1), 9_000);
    const [span] = await find(env, "web");
    await page.goto(new URL(`/trace/${span!.traceId}`, env.PAGE).href, { waitUntil: "networkidle" });
    await page.getByText("bank.example").first().waitFor();
  },
} satisfies Try;
