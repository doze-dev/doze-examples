import type { Env, Try } from "../runner/recipe.ts";

async function ask(env: Env, method: string, path: string, body?: unknown): Promise<any> {
  const r = await fetch(new URL(path, env.MEILISEARCH_URL), { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${await r.text()}`);
  return r.json();
}

/** Adds documents and waits until they can be found. */
async function add(env: Env, index: string, documents: object[]): Promise<void> {
  const { taskUid } = await ask(env, "POST", `/indexes/${index}/documents`, documents);
  for (;;) {
    const { status, error } = await ask(env, "GET", `/tasks/${taskUid}`);
    if (status === "succeeded") return;
    if (status === "failed") throw new Error(JSON.stringify(error));
    await Bun.sleep(100);
  }
}

const products = [
  ["Sourdough loaf", "Bread", "Baked this morning, with a dark crust.", 4.2],
  ["Tomatoes on the vine", "Vegetables", "Ripe and sweet, from a farm nearby.", 2.4],
  ["Oat milk", "Drinks", "For coffee, cereal and baking.", 1.9],
  ["Basil in a pot", "Herbs", "Keeps growing on a sunny windowsill.", 1.9],
  ["Olive bread", "Bread", "With green olives and rosemary.", 3.8],
  ["Tomato and basil sauce", "Pantry", "Slowly cooked, ready for pasta.", 3.1],
  ["Dried tomatoes", "Pantry", "In olive oil, with a little garlic.", 4.6],
  ["Cherry tomatoes", "Vegetables", "Small, firm and very sweet.", 2.9],
].map(([name, aisle, about, price], id) => ({ id, name, aisle, about, price }));

export default {
  version: async (env) => (await ask(env, "GET", "/version")).pkgVersion,
  write: (env) => add(env, "products", products),
  read: async (env) => {
    const { hits } = await ask(env, "POST", "/indexes/products/search", { q: "sordough" });
    if (hits[0]?.name !== "Sourdough loaf") throw new Error(`found ${JSON.stringify(hits)}`);
  },
  page: /<!doctype html>/i,
  picture: async (page, env) => {
    await page.goto(env.PAGE!, { waitUntil: "networkidle" });
    // The panel with its first steps, away.
    await page.getByText("Getting started").locator("xpath=following::button[1] | preceding::button[1]").last().click();
    await page.locator("input[type=search]").first().fill("tomat");
    await page.getByText("Cherry").first().waitFor();
  },
} satisfies Try;
