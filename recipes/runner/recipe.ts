// A recipe as its folder has it: what recipe.md says of it, and what a try is. README.md describes the format.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Page } from "playwright";

export const ROOT = resolve(import.meta.dir, "..");
export const CATEGORIES = ["databases", "caches and queues", "search", "email", "sign-in", "monitoring", "workflows", "ai", "admin tools", "webhooks"] as const;

/** One way to run it: `container` is `doze.hcl`, `installed` is `installed/doze.hcl`. The first is the better one. */
export type Way = {
  way: "container" | "installed";
  /** Why somebody would choose it. Asked for where there are two. */
  why?: string;
  /** What to do before the first `doze up`; only an installed program has it. */
  install?: string;
  /** What an app is given: a variable, and the expression doze.hcl fills it with. */
  connect?: Record<string, string>;
  /** The block whose web page it is, and the expression that leads there. A service's page is its `console`. */
  page?: { block: string; at?: string; /** Where on the site it is, when not at its front. */ path?: string };
};

export type Front = {
  title: string;
  /** What it is, in a sentence. */
  line: string;
  category: (typeof CATEGORIES)[number];
  /** The maker's own site, and their documentation. */
  homepage: string;
  docs: string;
  /** What each port is for. */
  ports: Record<string, string>;
  /** The first login, as it is typed. */
  login?: string;
  ways: Way[];
  /** Files of the folder that a block mounts. */
  files?: string[];
  goes_well_with?: string[];
  /** Other words people look for it by. */
  also?: string[];
  /** What the picture shows. */
  picture?: string;
  /** Why it is not listed yet: it could not be tried. */
  held?: string;
};

export type Env = Record<string, string>;

/** How a recipe is tried, as an app would use it. `env` has the variables of `connect`, and PAGE where it has a page. */
export type Try = {
  /** The version the program says it is. */
  version(env: Env): Promise<string>;
  write(env: Env): Promise<void>;
  /** Throws unless what `write` wrote is there. */
  read(env: Env): Promise<void>;
  /** `false`: it keeps nothing over a sleep, so `read` has to throw then. */
  keeps?: false;
  /** Words its web page has. */
  page?: string | RegExp;
  /**
   * Fills it with believable data and leaves the browser where the picture is taken. What it returns is the part to take:
   * some makers ask that their logo isn't used, so the part without it.
   */
  picture?: (page: Page, env: Env) => Promise<void | { x: number; y: number; width: number; height: number }>;
};

export type Recipe = { name: string; dir: string; front: Front; body: string };

export const hclOf = (way: Way["way"]) => (way === "container" ? "doze.hcl" : "installed/doze.hcl");

export function recipes(): Recipe[] {
  return readdirSync(ROOT)
    .filter((n) => existsSync(join(ROOT, n, "recipe.md")))
    .sort()
    .map(recipe);
}

export function recipe(name: string): Recipe {
  const dir = join(ROOT, name);
  const src = readFileSync(join(dir, "recipe.md"), "utf8");
  const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${name}/recipe.md has no front matter`);
  return { name, dir, front: Bun.YAML.parse(m[1]!) as Front, body: m[2]!.trim() };
}

/** What a try holds for: the blocks, the files they mount, and what an app is given. The words may change without one. */
export function print(r: Recipe): string {
  const h = createHash("sha256");
  for (const w of r.front.ways) {
    h.update(readFileSync(join(r.dir, hclOf(w.way))));
    h.update(JSON.stringify([w.connect ?? {}, w.page ?? {}]));
  }
  for (const f of r.front.files ?? []) h.update(readFileSync(join(r.dir, f)));
  return h.digest("hex").slice(0, 16);
}

/** The last time each recipe passed. The website lists no other. */
export type Tried = Record<string, { date: string; print: string; doze: string; engine: string; ways: Partial<Record<Way["way"], string>> }>;
export const TRIED = join(ROOT, "tried.json");
export const tried = (): Tried => (existsSync(TRIED) && statSync(TRIED).size ? JSON.parse(readFileSync(TRIED, "utf8")) : {});
