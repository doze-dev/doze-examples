import { SQL } from "bun";
import type { Env, Try } from "../runner/recipe.ts";

async function ask<T>(env: Env, f: (sql: SQL) => Promise<T>): Promise<T> {
  const sql = new SQL(env.DATABASE_URL!, { max: 1, connectionTimeout: 60 });
  try {
    return await f(sql);
  } finally {
    await sql.end();
  }
}

export default {
  version: (env) => ask(env, async (sql) => (await sql`SHOW server_version`)[0].server_version.split(" ")[0]),
  write: (env) =>
    ask(env, async (sql) => {
      await sql`CREATE TABLE products (id serial PRIMARY KEY, name text NOT NULL)`;
      await sql`INSERT INTO products (name) VALUES (${"Sourdough loaf"}), (${"Oat milk"})`;
    }),
  read: (env) =>
    ask(env, async (sql) => {
      const rows = await sql`SELECT name FROM products ORDER BY id`;
      if (rows.map((r: { name: string }) => r.name).join() !== "Sourdough loaf,Oat milk") throw new Error(`read ${JSON.stringify(rows)}`);
    }),
} satisfies Try;
