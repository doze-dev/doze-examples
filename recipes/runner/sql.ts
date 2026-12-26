// The try of the databases that speak MySQL.
import { SQL } from "bun";
import type { Env, Try } from "./recipe.ts";

async function ask<T>(env: Env, f: (sql: SQL) => Promise<T>): Promise<T> {
  const sql = new SQL(env.DATABASE_URL!, { max: 1, connectionTimeout: 60 });
  try {
    return await f(sql);
  } finally {
    await sql.end();
  }
}

export const mysql: Try = {
  version: (env) => ask(env, async (sql) => (await sql`SELECT version() AS v`)[0].v.split("-")[0]),
  write: (env) =>
    ask(env, async (sql) => {
      await sql`CREATE TABLE products (id int AUTO_INCREMENT PRIMARY KEY, name varchar(80) NOT NULL)`;
      await sql`INSERT INTO products (name) VALUES (${"Sourdough loaf"}), (${"Oat milk"})`;
    }),
  read: (env) =>
    ask(env, async (sql) => {
      const rows = await sql`SELECT name FROM products ORDER BY id`;
      if (rows.map((r: { name: string }) => r.name).join() !== "Sourdough loaf,Oat milk") throw new Error(`read ${JSON.stringify(rows)}`);
    }),
};
