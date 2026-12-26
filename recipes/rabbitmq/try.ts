import amqp from "amqplib";
import type { Env, Try } from "../runner/recipe.ts";

async function ask<T>(env: Env, f: (c: amqp.ConfirmChannel) => Promise<T>): Promise<T> {
  const c = await amqp.connect(env.AMQP_URL!, { timeout: 60_000 });
  try {
    return await f(await c.createConfirmChannel());
  } finally {
    await c.close();
  }
}
const send = async (c: amqp.ConfirmChannel, queue: string, count: number) => {
  await c.assertQueue(queue, { durable: true });
  for (let i = 0; i < count; i++) c.sendToQueue(queue, Buffer.from(`order ${1042 + i}`), { persistent: true });
  await c.waitForConfirms();
};

export default {
  version: async (env) => {
    const r = await fetch(new URL("/api/overview", env.PAGE), { headers: { authorization: `Basic ${btoa("app:app")}` } });
    return ((await r.json()) as { rabbitmq_version: string }).rabbitmq_version;
  },
  write: (env) => ask(env, (c) => send(c, "orders", 1)),
  read: (env) =>
    ask(env, async (c) => {
      const got = await c.get("orders");
      if (!got || got.content.toString() !== "order 1042") throw new Error("the message is not there");
      c.nack(got);
    }),
  page: "RabbitMQ",
  picture: async (page, env) => {
    const c = await amqp.connect(env.AMQP_URL!);
    const ch = await c.createConfirmChannel();
    for (const [q, n] of [["invoices", 12], ["parcels", 31], ["receipts", 4], ["stock-updates", 57]] as const) await send(ch, q, n);
    await ch.consume("parcels", () => {}, { noAck: false });
    await page.goto(env.PAGE!);
    await page.fill("input[name=username]", "app");
    await page.fill("input[name=password]", "app");
    await page.click("input[type=submit]");
    await page.getByRole("link", { name: "Queues" }).first().click();
    await page.getByRole("link", { name: "stock-updates" }).waitFor();
    await page.waitForTimeout(6000);
    await c.close();
    await page.setViewportSize({ width: 1280, height: 900 });
    return { x: 0, y: 92, width: 1280, height: 800 };
  },
} satisfies Try;
