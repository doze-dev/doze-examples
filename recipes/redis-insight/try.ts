import type { Env, Try } from "../runner/recipe.ts";
import redis from "../valkey/try.ts";

async function ask(env: Env, path: string, method = "GET", body?: unknown): Promise<any> {
  const r = await fetch(new URL(`/api${path}`, env.PAGE), { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.headers.get("content-type")?.includes("json") ? r.json() : undefined;
}
/** The store it was told of, which has to answer. */
async function store(env: Env): Promise<string> {
  const all = (await ask(env, "/databases")) as { id: string; name: string }[];
  const cache = all.find((d) => d.name === "cache");
  if (!cache) throw new Error(`the store is not in its list: ${JSON.stringify(all)}`);
  await ask(env, `/databases/${cache.id}/connect`);
  return cache.id;
}

export default {
  version: async (env) => (await ask(env, "/info")).appVersion,
  // As someone who accepts its terms and sends nothing to its makers.
  write: async (env) => {
    const spec = await ask(env, "/settings/agreements/spec");
    const agreements = Object.fromEntries(Object.keys(spec.agreements).map((k) => [k, k === "eula"]));
    await ask(env, "/settings", "PATCH", { agreements });
    await redis.write(env);
    await store(env);
  },
  read: async (env) => {
    if ((await ask(env, "/settings")).agreements?.eula !== true) throw new Error("it forgot that its terms were accepted");
    await store(env);
    await redis.read(env);
  },
  page: "Redis Insight",
} satisfies Try;
