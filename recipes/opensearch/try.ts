import type { Env, Try } from "../runner/recipe.ts";

async function ask(env: Env, method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(new URL(path, env.OPENSEARCH_URL), { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${await r.text()}`);
  return r.json();
}

export default {
  version: async (env) => (await ask(env, "GET", "/")).version.number,
  write: async (env) => void (await ask(env, "PUT", "/products/_doc/1?refresh=true", { name: "Sourdough loaf", aisle: "Bread" })),
  read: async (env) => {
    const got = await ask(env, "POST", "/products/_search", { query: { match: { name: { query: "sordough", fuzziness: "AUTO" } } } });
    if (got.hits.hits[0]?._source.name !== "Sourdough loaf") throw new Error(`found ${JSON.stringify(got.hits)}`);
  },
} satisfies Try;
