import { jetstream, jetstreamManager } from "@nats-io/jetstream";
import { connect, type NatsConnection } from "@nats-io/transport-node";
import type { Env, Try } from "../runner/recipe.ts";

async function ask<T>(env: Env, f: (c: NatsConnection) => Promise<T>): Promise<T> {
  const c = await connect({ servers: env.NATS_URL!, timeout: 60_000 });
  try {
    return await f(c);
  } finally {
    await c.close();
  }
}

export default {
  version: (env) => ask(env, async (c) => c.info!.version),
  write: (env) =>
    ask(env, async (c) => {
      await (await jetstreamManager(c)).streams.add({ name: "ORDERS", subjects: ["orders.>"] });
      await jetstream(c).publish("orders.placed", "order 1042");
    }),
  read: (env) =>
    ask(env, async (c) => {
      const got = await (await jetstreamManager(c)).streams.getMessage("ORDERS", { last_by_subj: "orders.placed" });
      if (got?.string() !== "order 1042") throw new Error("the message is not there");
    }),
} satisfies Try;
