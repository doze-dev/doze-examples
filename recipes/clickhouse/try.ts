import type { Env, Try } from "../runner/recipe.ts";

async function ask(env: Env, sql: string): Promise<string> {
  const at = new URL(env.CLICKHOUSE_URL!);
  const headers = { authorization: `Basic ${btoa(`${at.username}:${at.password}`)}`, "x-clickhouse-database": at.pathname.slice(1) };
  const r = await fetch(at.origin, { method: "POST", headers, body: sql });
  const text = await r.text();
  if (!r.ok) throw new Error(text);
  return text.trim();
}

export default {
  version: (env) => ask(env, "SELECT version()"),
  write: async (env) => {
    await ask(env, "CREATE TABLE visits (page String, at DateTime) ENGINE = MergeTree ORDER BY at");
    await ask(env, "INSERT INTO visits SELECT 'opening hours', now() FROM numbers(1000)");
  },
  read: async (env) => {
    const got = await ask(env, "SELECT count() FROM visits WHERE page = 'opening hours'");
    if (got !== "1000") throw new Error(`read ${got}`);
  },
  page: "<html",
  picture: async (page, env) => {
    await ask(env, "INSERT INTO visits SELECT arrayConcat(arrayWithConstant(7, 'home'), arrayWithConstant(5, 'search'), arrayWithConstant(3, 'bread'), arrayWithConstant(2, 'vegetables'), arrayWithConstant(2, 'recipes'), ['checkout'])[1 + cityHash64(number) % 20], now() - number % 86400 FROM numbers(240000)");
    const q = "SELECT page, count() AS visits, round(100 * visits / sum(visits) OVER (), 1) AS percent\nFROM visits\nGROUP BY page\nORDER BY visits DESC";
    await page.setViewportSize({ width: 1100, height: 1500 });
    await page.goto(`${env.PAGE}?user=app#${btoa(q)}`);
    await page.fill("#password", "app");
    await page.fill("textarea", q.replace("FROM visits", "FROM app.visits"));
    await page.click("#run");
    await page.getByText("vegetables").first().waitFor();
    return { x: 46, y: 0, width: 1040, height: 650 };
  },
} satisfies Try;
