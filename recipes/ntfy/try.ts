import { readFileSync } from "node:fs";
import type { Env, Try } from "../runner/recipe.ts";

type Note = { topic: string; title?: string; message: string; tags?: string[]; priority?: number };
const send = async (env: Env, note: Note) => {
  const r = await fetch(env.NTFY_URL!, { method: "POST", body: JSON.stringify(note) });
  if (!r.ok) throw new Error(`ntfy said ${r.status}: ${await r.text()}`);
};
const kept = async (env: Env, topic: string) => {
  const r = await fetch(new URL(`/${topic}/json?poll=1`, env.NTFY_URL));
  return (await r.text()).split("\n").filter(Boolean).map((l) => JSON.parse(l) as Note);
};

export default {
  // It tells its version to an administrator only, and here nobody signs in. The image's tag is the exact version.
  version: async () => readFileSync(new URL("./doze.hcl", import.meta.url), "utf8").match(/ntfy:v([\d.]+)"/)![1]!,
  write: (env) => send(env, { topic: "orders", title: "Order 1042", message: "Two loaves, paid" }),
  read: async (env) => {
    const got = await kept(env, "orders");
    if (!got.some((n) => n.title === "Order 1042" && n.message === "Two loaves, paid")) throw new Error(`the message is not there: ${JSON.stringify(got)}`);
  },
  page: "ntfy",
  picture: async (page, env) => {
    const messages: Note[] = [
      { topic: "orders", title: "Order 1043", message: "Oat milk and basil, for Thursday between 9 and 11.", tags: ["shopping_cart"] },
      { topic: "orders", title: "Olive oil is running low", message: "Four bottles left. The last order took two.", tags: ["warning"], priority: 4 },
      { topic: "orders", title: "Order 1041 was delivered", message: "Left with the neighbour at number 12.", tags: ["white_check_mark"] },
      { topic: "orders", title: "Order 1044", message: "Tomatoes, two sourdough loaves and a jar of honey, to be collected.", tags: ["shopping_cart"] },
    ];
    for (const m of messages) {
      await send(env, m);
      // They are sorted by the second.
      await page.waitForTimeout(1100);
    }
    await send(env, { topic: "nightly-backup", title: "Backup done", message: "All tables, in 41 seconds." });
    // Opening a topic's address subscribes the page to it.
    for (const topic of ["nightly-backup", "orders"]) {
      await page.goto(new URL(topic, env.PAGE).href);
      await page.getByText(topic === "orders" ? "Order 1044" : "Backup done").first().waitFor();
    }
    // This browser allows no notifications, and the page says so.
    await page.getByRole("alert").getByRole("button").click();
    // Its opening picture fades. The bar above, with ntfy's logo, is left out.
    await page.waitForTimeout(3000);
    await page.setViewportSize({ width: 1280, height: 864 });
    return { x: 0, y: 64, width: 1280, height: 800 };
  },
} satisfies Try;
