import type { Env, Try } from "../runner/recipe.ts";

async function ask(env: Env, path: string, body?: unknown): Promise<any> {
  const r = await fetch(new URL(path, env.OLLAMA_HOST), { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(600_000) });
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${await r.text()}`);
  return r.json();
}

export default {
  version: async (env) => (await ask(env, "/api/version")).version,
  // A very small model of a useful kind: it turns text into numbers to search by.
  write: async (env) => {
    const got = await ask(env, "/api/pull", { model: "all-minilm", stream: false });
    if (got.status !== "success") throw new Error(JSON.stringify(got));
  },
  read: async (env) => {
    const own = await ask(env, "/api/embed", { model: "all-minilm", input: "a loaf of bread" });
    const r = await fetch(`${env.OPENAI_BASE_URL}/embeddings`, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer any" }, body: JSON.stringify({ model: "all-minilm", input: "a loaf of bread" }) });
    const openai = (await r.json()) as { data: { embedding: number[] }[] };
    if (own.embeddings[0]?.length !== 384 || openai.data[0]?.embedding.length !== 384) throw new Error("no answer from the model");
  },
} satisfies Try;
