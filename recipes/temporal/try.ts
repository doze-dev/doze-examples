import { Client, Connection } from "@temporalio/client";
import type { Env, Try } from "../runner/recipe.ts";

async function ask<T>(env: Env, f: (c: Client) => Promise<T>): Promise<T> {
  const connection = await Connection.connect({ address: env.TEMPORAL_ADDRESS!, connectTimeout: "60s" });
  try {
    return await f(new Client({ connection }));
  } finally {
    await connection.close();
  }
}

const start = (c: Client, workflowId: string, type: string, args: unknown[]) => c.workflow.start(type, { taskQueue: "shop", workflowId, args });

export default {
  version: (env) => ask(env, async (c) => `Temporal Server ${(await c.workflowService.getSystemInfo({})).serverVersion}`),
  write: (env) => ask(env, async (c) => void (await start(c, "order-1042", "DeliverOrder", [{ order: 1042 }]))),
  read: (env) =>
    ask(env, async (c) => {
      const got = await c.workflow.getHandle("order-1042").describe();
      if (got.status.name !== "RUNNING") throw new Error(`the workflow is ${got.status.name}`);
    }),
  page: /<!doctype html>/i,
  picture: async (page, env) => {
    await ask(env, async (c) => {
      for (const [id, type] of [["order-1043", "DeliverOrder"], ["order-1044", "DeliverOrder"], ["refund-318", "RefundPayment"], ["newsletter-december", "SendNewsletter"], ["order-1045", "DeliverOrder"], ["stock-count-tuesday", "CountStock"], ["order-1041", "DeliverOrder"], ["refund-317", "RefundPayment"]] as const) await start(c, id, type, []);
      await c.workflow.getHandle("refund-317").cancel();
      await c.workflow.getHandle("order-1041").terminate("Paid twice");
    });
    await page.goto(new URL("/namespaces/default/workflows", env.PAGE).href, { waitUntil: "networkidle" });
    await page.getByText("stock-count-tuesday").first().waitFor();
  },
} satisfies Try;
