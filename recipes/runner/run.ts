// Tries recipes on a containers engine and a doze home of this run's own, and writes down which passed (tried.json).
//
//   bun runner/run.ts [recipe…] --engine DIR [--doze PATH] [--way container|installed] [--pictures] [--home DIR] [--keep-images] [--memory 5g]
//
//   --engine       the folder of a containers engine: libexec/doze-containers of a release
//   --doze         the doze to try them with; `doze` on the PATH when it is not given
//   --way          only this way; nothing is written down then
//   --pictures     take the picture of the web page again
//   --home DIR     work there and leave it, in place of a temporary folder: a short path, as sockets are in it
//   --keep-images  leave the images: for the next recipe, and with --home for the next run
//   --path DIR     where installed programs are looked for first
//
// Each recipe is started, written to as an app would, left alone until it sleeps, woken by connecting and read back; made
// again from its image and read back once more; and its web page is asked for. Nothing of yours is used: HOME, DOZE_HOME
// and the engine are in a temporary folder, names are off, and the ports are free ones.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { Glob } from "bun";
import { type Copy, copy } from "./copy.ts";
import { Engine } from "./engine.ts";
import { shoot } from "./picture.ts";
import { type Env, hclOf, print, type Recipe, recipe, recipes, TRIED, tried, type Try, type Way } from "./recipe.ts";

const { values: opt, positionals } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  options: { engine: { type: "string" }, doze: { type: "string" }, way: { type: "string" }, path: { type: "string" }, home: { type: "string" }, memory: { type: "string", default: "5g" }, pictures: { type: "boolean" }, "keep-images": { type: "boolean" } },
});
const doze = opt.doze ? resolve(opt.doze) : Bun.which("doze");
if (!opt.engine || !doze) {
  console.error("run.ts: say where a containers engine is with --engine DIR, and a doze with --doze PATH");
  process.exit(2);
}
const all = positionals.length ? positionals.map(recipe) : recipes().filter((r) => !r.front.held);

const work = opt.home ? resolve(opt.home) : mkdtempSync(join(tmpdir(), "r-"));
const home = join(work, "d");
mkdirSync(join(home, "shared"), { recursive: true });
// No daemon of this run joins the computer's names service.
writeFileSync(join(home, "shared", "names-off"), "");
const env: Env = {
  PATH: [opt.path && resolve(opt.path), process.env.PATH].filter(Boolean).join(":"),
  TMPDIR: tmpdir(),
  HOME: work,
  DOZE_HOME: home,
  DOZE_ZONE: "off",
  DOZE_NO_UPDATE_NOTIFIER: "1",
  LANG: "en_US.UTF-8",
};
const engine = new Engine(home, opt.engine, env);

// No connection is kept open after an answer: it would count as somebody using the block, and hold it awake for minutes.
const plain = globalThis.fetch;
globalThis.fetch = Object.assign((url: string | URL | Request, init?: BunFetchRequestInit) => plain(url, { keepalive: false, ...init }), plain);

async function run(cwd: string, ...argv: string[]): Promise<string> {
  const p = Bun.spawn([doze!, ...argv, "--no-color"], { cwd, env, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
  if (code !== 0) throw new Error(`doze ${argv.join(" ")} ended with ${code}\n${out}${err}`);
  return out;
}
const json = async <T>(cwd: string, ...argv: string[]) => (JSON.parse(await run(cwd, ...argv, "--json")) as { data: T }).data;

type Service = { name: string; word: string; conns: number; memBytes: number };
const status = async (c: Copy) => (await json<{ services: Service[] }>(c.dir, "status")).services;

async function asleep(c: Copy): Promise<void> {
  for (const name of c.stays) await run(c.dir, "sleep", name);
  let last: Service[] = [];
  for (const until = Date.now() + 120_000; Date.now() < until; await Bun.sleep(1000)) {
    last = await status(c);
    if (last.every((s) => s.word === "asleep")) return;
  }
  throw new Error(`still awake after two minutes: ${last.map((s) => `${s.name} ${s.word}, ${s.conns} connections`).join("; ")}`);
}

async function timed<T>(what: string, f: () => Promise<T>): Promise<T> {
  const from = performance.now();
  const got = await f();
  console.log(`    ${what.padEnd(34)} ${((performance.now() - from) / 1000).toFixed(1)}s`);
  return got;
}

/** Without names a visit to a service's console does not wake it; a connection to its port does, held until it is there. */
async function wake(c: Copy): Promise<void> {
  if (!c.port || !c.console) return;
  const socket = await Bun.connect({ hostname: "127.0.0.1", port: c.port, socket: { data() {} } });
  for (const until = Date.now() + 60_000; Date.now() < until; await Bun.sleep(100)) if (await fetch(c.console).then(() => true, () => false)) break;
  socket.end();
}

async function look(url: string, says: string | RegExp): Promise<void> {
  const r = await fetch(url, { headers: { accept: "text/html" }, signal: AbortSignal.timeout(60_000) });
  const text = await r.text();
  if (!r.ok || !(typeof says === "string" ? text.includes(says) : says.test(text))) throw new Error(`${url} answered ${r.status} without ${says}: ${text.slice(0, 200)}`);
}

let tries = 0;

/** One way of one recipe; the version it had. */
async function attempt(r: Recipe, w: Way, t: Try): Promise<string> {
  await run(join(r.dir, w.way === "container" ? "" : "installed"), "fmt", "--check");
  await run(join(r.dir, w.way === "container" ? "" : "installed"), "lint");
  // Short, as a socket's path has room for 103 bytes and the temporary folder may take half of them.
  const dir = join(work, String(tries++));
  rmSync(dir, { recursive: true, force: true });
  const c = await copy(r, w, dir);
  try {
    // First by itself: `doze up` gives a download ten minutes, too few for a large image on a slow line.
    const images = w.way === "container" ? [...readFileSync(join(r.dir, hclOf(w.way)), "utf8").matchAll(/^\s+image\s*= "([^"]+)"/gm)].map((m) => m[1]!) : [];
    if (images.length) await timed("download", async () => { for (const i of images) await run(c.dir, "containers", "pull", i); });
    await timed("up", () => run(c.dir, "up"));
    const outs = async () => {
      const e: Env = Object.fromEntries((await json<{ name: string; value: unknown }[]>(c.dir, "output")).map((o) => [o.name, String(o.value)]));
      if (w.page && !e.PAGE) e.PAGE = c.console!;
      return e;
    };
    let e = await outs();
    const version = await t.version(e);
    await timed(`write (${version})`, () => t.write(e));
    await t.read(e);
    if (w.page) await timed("its web page", () => look(e.PAGE!, t.page!));
    if (opt.pictures && t.picture && w === r.front.ways[0]) await shoot(r, t, e);
    const mem = (await status(c)).map((s) => `${s.name} ${Math.round(s.memBytes / 2 ** 20)} MB`);
    console.log(`    memory, awake: ${mem.join(", ")}`);
    await timed("asleep by itself", () => asleep(c));
    if (t.keeps === false) {
      if (await t.read(e).then(() => true, () => false)) throw new Error("recipe says it keeps nothing, but it did");
      await t.write(e);
      await t.read(e);
    } else {
      await timed("woken by a connection, and read", () => wake(c).then(() => t.read(e)));
      if (w.way === "container") {
        await timed("made again from its image", () => run(c.dir, "up", "--var", "again=yes"));
        e = await outs();
        await timed("read again", () => t.read(e));
      }
    }
    if (w.page) {
      await timed("asleep by itself, again", () => asleep(c));
      await timed("woken, and its page", () => wake(c).then(() => look(e.PAGE!, t.page!)));
    }
    return version;
  } catch (err) {
    for (const b of c.blocks) console.log(`    --- the last of ${b}'s log\n${(await run(c.dir, "logs", b, "--tail", "25").catch(String)).trimEnd()}`);
    throw err;
  } finally {
    await run(c.dir, "down").catch((x) => console.log(String(x)));
    rmSync(join(home, "projects"), { recursive: true, force: true });
  }
}

let failed = 0;
let ending: Promise<void> | null = null;
/** Stopped halfway, a project's doze is still up: its own file says which process it is. */
const daemons = () => {
  for (const f of new Glob("projects/*/run/doze.pid").scanSync({ cwd: home })) {
    try {
      process.kill(Number(readFileSync(join(home, f), "utf8")), "SIGTERM");
    } catch {
      // It has ended.
    }
  }
};
const end = () => (ending ??= Bun.sleep(0).then(daemons).then(() => Bun.sleep(500)).then(() => engine.stop()).finally(() => opt.home || rmSync(work, { recursive: true, force: true })));
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => void end().then(() => process.exit(130)));

try {
  await engine.start();
  await run(work, "containers", "settings", "memory", opt.memory);
  const said = (await run(work, "version")).trim();
  const engineVersion = await engine.version();
  for (const r of all) {
    const t = (await import(join(r.dir, "try.ts"))).default as Try;
    const ways: Partial<Record<Way["way"], string>> = {};
    let ok = true;
    for (const w of r.front.ways) {
      if (opt.way && opt.way !== w.way) continue;
      console.log(`  ${r.name}, ${w.way}`);
      try {
        ways[w.way] = await attempt(r, w, t);
        console.log(`ok  ${r.name}, ${w.way}`);
      } catch (e) {
        ok = false;
        failed++;
        console.log(`FAILED ${r.name}, ${w.way}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    await engine.clean(!opt["keep-images"]);
    if (ok && r.front.ways.every((w) => ways[w.way])) {
      const now = { ...tried(), [r.name]: { date: new Date().toISOString().slice(0, 10), print: print(r), doze: said, engine: engineVersion, ways } };
      writeFileSync(TRIED, `${JSON.stringify(Object.fromEntries(Object.entries(now).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
    }
  }
} finally {
  await end();
}
console.log(failed ? `${failed} failed` : `${all.length} recipes passed`);
process.exit(failed ? 1 : 0);
