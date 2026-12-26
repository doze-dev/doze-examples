import { MongoClient } from "mongodb";
import type { Env, Try } from "../runner/recipe.ts";

async function ask<T>(env: Env, f: (c: MongoClient) => Promise<T>): Promise<T> {
  const c = new MongoClient(env.MONGODB_URI!, { serverSelectionTimeoutMS: 60_000 });
  try {
    return await f(await c.connect());
  } finally {
    await c.close();
  }
}

export default {
  version: (env) => ask(env, async (c) => (await c.db("admin").command({ buildInfo: 1 })).version),
  write: (env) => ask(env, async (c) => void (await c.db("shop").collection("products").insertOne({ name: "Oat milk" }))),
  read: (env) =>
    ask(env, async (c) => {
      if (!(await c.db("shop").collection("products").findOne({ name: "Oat milk" }))) throw new Error("the document is not there");
    }),
} satisfies Try;
