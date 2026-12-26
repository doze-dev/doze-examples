// The copy of a recipe that is run: the same blocks at ports that are free, without names, asleep after seconds, and with
// an output for each variable an app is given.
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { hclOf, type Recipe, type Way } from "./recipe.ts";

/** A free port that no doze gives out (20,000 to 32,000) and no system does (from 49,152). */
async function free(): Promise<number> {
  for (;;) {
    const port = 33_000 + Math.floor(Math.random() * 15_000);
    const ok = await new Promise<boolean>((done) => {
      const s = createServer();
      s.once("error", () => done(false));
      s.listen(port, "127.0.0.1", () => s.close(() => done(true)));
    });
    if (ok) return port;
  }
}

export type Copy = { dir: string; blocks: string[]; stays: string[]; console?: string; /** The port of the block that has the console. */ port?: number };

export async function copy(r: Recipe, w: Way, into: string): Promise<Copy> {
  cpSync(w.way === "container" ? r.dir : join(r.dir, "installed"), into, { recursive: true });
  const blocks: string[] = [];
  const stays: string[] = [];
  const out: string[] = [];
  let kind = "";
  // On this computer a port that is written out moves to the same free one everywhere in the file.
  const moved = new Map<string, number>();
  const move = async (port: string) => moved.get(port) ?? moved.set(port, await free()).get(port)!;
  for (let line of readFileSync(join(r.dir, hclOf(w.way)), "utf8").split("\n")) {
    const head = line.match(/^(container|service|app|task) "([^"]+)"/);
    if (head) {
      kind = head[1]!;
      if (kind !== "task") blocks.push(head[2]!);
    }
    const port = line.match(/^(\s+)port(\s*)= (\d+)$/);
    if (port && kind === "container") {
      out.push(line, `${port[1]}host_port = ${await free()}`);
      continue;
    }
    if (port) line = `${port[1]}port${port[2]}= ${await move(port[3]!)}`;
    else if (kind !== "container") for (const m of line.matchAll(/127\.0\.0\.1:(\d+)/g)) line = line.replace(m[0], `127.0.0.1:${await move(m[1]!)}`);
    if (kind !== "container" && !port) for (const [from, to] of moved) line = line.replace(new RegExp(`\\b${from}\\b`), `${to}`);
    if (/^\s+sleep\s*= "never"/.test(line)) stays.push(blocks.at(-1)!);
    else line = line.replace(/^(\s+sleep\s*= )".*"/, '$1"6s"');
    out.push(line);
  }
  const outputs = { ...w.connect, ...(w.page?.at ? { PAGE: w.page.at } : {}) };
  out.unshift(`stack = "try-${r.name}"`, "", "variable \"again\" {\n  type    = string\n  default = \"no\"\n}", "", "defaults {\n  names = false\n  sleep = \"6s\"\n  env   = { MADE_AGAIN = var.again }\n}", "");
  for (const [k, v] of Object.entries(outputs)) out.push(`output "${k}" {\n  value = ${v}\n}`);
  const text = out.join("\n");
  writeFileSync(join(into, "doze.hcl"), text);
  const page = text.match(/^\s+console\s*= "([^"]+)"/m)?.[1];
  return { dir: into, blocks, stays, console: page, port: page ? Number(text.match(/^\s+port\s*= (\d+)$/m)?.[1]) : undefined };
}
