import type { Env, Try } from "../runner/recipe.ts";

async function ask(env: Env, method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(new URL(path, env.QDRANT_URL), { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${await r.text()}`);
  return r.json();
}
const products = [["Sourdough loaf", "Bread"], ["Olive bread", "Bread"], ["Rye rolls", "Bread"], ["Oat milk", "Drinks"], ["Apple juice", "Drinks"], ["Tomatoes on the vine", "Vegetables"], ["Basil in a pot", "Herbs"], ["Red lentils", "Pantry"]];
const vector = (i: number) => [Math.sin(i), Math.cos(i), Math.sin(i * 2), Math.cos(i * 3)];

export default {
  version: async (env) => (await ask(env, "GET", "/")).version,
  write: async (env) => {
    await ask(env, "PUT", "/collections/products", { vectors: { size: 4, distance: "Cosine" } });
    await ask(env, "PUT", "/collections/products/points?wait=true", { points: products.map(([name, aisle], i) => ({ id: i + 1, vector: vector(i), payload: { name, aisle } })) });
  },
  read: async (env) => {
    const got = await ask(env, "POST", "/collections/products/points/query", { query: vector(3), limit: 1, with_payload: true });
    if (got.result.points[0]?.payload.name !== "Oat milk") throw new Error(`found ${JSON.stringify(got.result)}`);
  },
  page: "Qdrant",
  picture: async (page, env) => {
    await page.goto(`${env.PAGE}#/collections/products`, { waitUntil: "networkidle" });
    await page.getByText("Sourdough loaf").first().waitFor();
  },
} satisfies Try;
