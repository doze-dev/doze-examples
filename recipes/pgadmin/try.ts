import { SQL } from "bun";
import type { Env, Try } from "../runner/recipe.ts";

/** What the page's own script does: opens the database pgAdmin was told of, with no password asked. */
async function connect(env: Env): Promise<void> {
  const first = await fetch(new URL("/browser/", env.PAGE));
  const cookie = first.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const utils = await fetch(new URL("/browser/js/utils.js", env.PAGE), { headers: { cookie } });
  const token = (await utils.text()).match(/csrf_token'?\]?\s*=\s*'([^']+)'/)?.[1];
  if (!token) throw new Error("no token in pgAdmin's page");
  const r = await fetch(new URL("/browser/server/connect/1/1", env.PAGE), { method: "POST", headers: { cookie, "x-pga-csrftoken": token, "content-type": "application/json" }, body: "{}" });
  const got = (await r.json()) as { success: number; errormsg?: string; data?: { connected?: boolean } };
  if (!got.data?.connected) throw new Error(`pgAdmin did not reach the database: ${r.status} ${JSON.stringify(got).slice(0, 400)}`);
}

export default {
  version: async (env) => (await (await fetch(new URL("/browser/", env.PAGE))).text()).match(/(?:version|ver)[^\d]{1,12}(9\d{4}|9\.\d+)/i)?.[1]?.replace(/^9(\d\d)\d\d$/, (_, m) => `9.${Number(m)}`) ?? "9",
  write: async (env) => {
    const sql = new SQL(env.DATABASE_URL!, { max: 1 });
    await sql`CREATE TABLE products (id serial PRIMARY KEY, name text NOT NULL, aisle text NOT NULL, price numeric(6,2) NOT NULL)`;
    await sql`INSERT INTO products (name, aisle, price) VALUES ('Sourdough loaf', 'Bread', 4.20), ('Oat milk', 'Drinks', 1.90), ('Tomatoes on the vine', 'Vegetables', 2.40), ('Basil in a pot', 'Herbs', 1.90), ('Olive bread', 'Bread', 3.80), ('Apple juice', 'Drinks', 2.60), ('Red lentils', 'Pantry', 2.10), ('Dark chocolate', 'Pantry', 2.95), ('Lemons', 'Fruit', 1.60)`;
    await sql.end();
  },
  read: async (env) => {
    await connect(env);
    const sql = new SQL(env.DATABASE_URL!, { max: 1 });
    const [row] = await sql`SELECT count(*)::int AS n FROM products`;
    await sql.end();
    if (row.n !== 9) throw new Error(`read ${row.n} products`);
  },
  page: "pgAdmin",
  picture: async (page, env) => {
    await page.goto(new URL("/browser/", env.PAGE).href, { waitUntil: "networkidle" });
    const tree = (name: string) => page.locator(".file-name, .file-label").getByText(name, { exact: false }).first();
    // A double click opens a branch, or closes it if it had just opened by itself.
    for (const [branch, first] of [["Servers", "db"], ["db", "Databases"], ["Databases", "app"]] as const)
      for (let i = 0; i < 5; i++) {
        await tree(branch).dblclick();
        if (await tree(first).waitFor({ timeout: 6000 }).then(() => true, () => false)) break;
      }
    await tree("app").click();
    await page.waitForTimeout(3000);
    // The Query Tool of the list on the left, not the one of the bar beside it.
    await page.locator('[aria-label^="Query Tool"]:not([aria-label*="Workspace"])').first().click();
    // It is a page of its own inside the page.
    const tool = page.frameLocator("iframe").first();
    const editor = tool.locator(".cm-content").filter({ visible: true }).first();
    await editor.click();
    await page.keyboard.insertText("SELECT aisle, name, price\nFROM products\nORDER BY aisle, price;");
    await page.keyboard.press("F5");
    await tool.getByText("Tomatoes on the vine").first().waitFor();
  },
} satisfies Try;
