import type { Page } from "playwright";
import type { Env, Try } from "../runner/recipe.ts";

const who = { email: "ann@example.net", password: "Local-only-1", firstName: "Ann", lastName: "Berg" };

async function ask(env: Env, method: string, path: string, body?: unknown, cookie = ""): Promise<{ data: any; cookie: string }> {
  const r = await fetch(new URL(`/rest${path}`, env.N8N_URL), { method, headers: { "content-type": "application/json", "browser-id": "try", cookie }, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(`${path} answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return { data: ((await r.json()) as { data: unknown }).data, cookie: r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
}
const signIn = async (env: Env) => (await ask(env, "POST", "/login", { emailOrLdapLoginId: who.email, password: who.password })).cookie;

const node = (name: string, type: string, x: number, y: number, parameters = {}, typeVersion = 1) => ({ id: crypto.randomUUID(), name, type: `n8n-nodes-base.${type}`, typeVersion, position: [x, y], parameters });
const to = (...names: string[]) => names.map((n) => ({ node: n, type: "main", index: 0 }));
const order = {
  name: "When an order comes in",
  nodes: [
    node("Order placed", "webhook", 0, 0, { path: "order-placed", httpMethod: "POST" }, 2),
    node("Ask the stock", "httpRequest", 220, 0, { url: "http://api.shop.doze:3000/stock" }, 4.2),
    node("Is it on the shelf?", "if", 440, 0, {}, 2),
    node("Tell the packers", "httpRequest", 680, -110, { method: "POST", url: "http://api.shop.doze:3000/parcels" }, 4.2),
    node("Order more", "httpRequest", 680, 110, { method: "POST", url: "http://api.shop.doze:3000/orders" }, 4.2),
  ],
  connections: { "Order placed": { main: [to("Ask the stock")] }, "Ask the stock": { main: [to("Is it on the shelf?")] }, "Is it on the shelf?": { main: [to("Tell the packers"), to("Order more")] } },
  settings: {},
};

export default {
  // It says its version to somebody signed in only, so the first account is made here.
  version: async (env) => {
    await ask(env, "POST", "/owner/setup", who);
    const { versionCli } = (await ask(env, "GET", "/settings", undefined, await signIn(env))).data;
    if (!versionCli) throw new Error("it does not say its version");
    return versionCli;
  },
  write: async (env) => {
    await ask(env, "POST", "/workflows", order, await signIn(env));
  },
  read: async (env) => {
    const { data } = await ask(env, "GET", "/workflows", undefined, await signIn(env));
    if (data?.[0]?.name !== order.name) throw new Error(`the workflow is not there: ${JSON.stringify(data).slice(0, 200)}`);
  },
  page: "n8n",
  picture: async (page: Page, env) => {
    await page.goto(new URL("/signin", env.N8N_URL).href);
    await page.locator("input").nth(0).fill(who.email);
    await page.locator("input[type=password]").fill(who.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/home|workflows/);
    const { data } = await ask(env, "GET", "/workflows", undefined, await signIn(env));
    await page.goto(new URL(`/workflow/${data[0].id}`, env.N8N_URL).href);
    await page.getByText("Tell the packers").first().waitFor({ timeout: 60_000 });
    await page.waitForTimeout(2500);
    await page.keyboard.press("Escape");
    await page.keyboard.press("1");
  },
} satisfies Try;
