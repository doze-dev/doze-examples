import type { Env, Try } from "../runner/recipe.ts";

/** One command of Memcached's own protocol, and its answer up to `end`. */
async function ask(env: Env, command: string, end: RegExp): Promise<string> {
  const [hostname, port] = env.MEMCACHED_SERVERS!.split(":");
  const answer = Promise.withResolvers<string>();
  let got = "";
  const s = await Bun.connect({
    hostname: hostname!,
    port: Number(port),
    socket: { data: (_, d) => void (end.test((got += d.toString())) && answer.resolve(got)), close: () => answer.reject(new Error(`closed after ${got}`)) },
  });
  s.write(`${command}\r\n`);
  try {
    return await answer.promise;
  } finally {
    s.end();
  }
}

export default {
  version: async (env) => (await ask(env, "version", /\n/)).trim().split(" ")[1]!,
  write: async (env) => void (await ask(env, "set basket 0 0 8\r\noat milk", /STORED/)),
  read: async (env) => {
    if (!(await ask(env, "get basket", /END/)).includes("oat milk")) throw new Error("the value is not there");
  },
  keeps: false,
} satisfies Try;
