// The try of everything that answers Redis commands.
import { RedisClient } from "bun";
import type { Env, Try } from "./recipe.ts";

async function ask<T>(env: Env, f: (c: RedisClient) => Promise<T>): Promise<T> {
  const c = new RedisClient(env.REDIS_URL!, { connectionTimeout: 60_000, autoReconnect: false });
  try {
    await c.connect();
    return await f(c);
  } finally {
    c.close();
  }
}

export const redis = (version: RegExp): Try => ({
  version: (env) => ask(env, async (c) => String(await c.send("INFO", ["server"])).match(version)?.[1] ?? "unknown"),
  write: (env) => ask(env, async (c) => void (await c.set("basket:42", "sourdough, oat milk"))),
  read: (env) =>
    ask(env, async (c) => {
      const got = await c.get("basket:42");
      if (got !== "sourdough, oat milk") throw new Error(`read ${got}`);
    }),
});
