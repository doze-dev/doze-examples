/**
 * Checks the recipes without running them: `bun run check`.
 *
 * Every recipe is either held back, with a reason, or passed its last try as it stands now.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CATEGORIES, hclOf, print, recipes, tried } from "./recipe.ts";

const all = recipes();
const passed = tried();
const wrong: string[] = [];
/** The blocks seen so far, by kind, name and image. */
const blocks = new Map<string, { of: string; text: string }>();

for (const r of all) {
  const say = (what: string) => wrong.push(`${r.name}: ${what}`);
  const f = r.front;
  for (const k of ["title", "line", "category", "homepage", "docs", "ports", "ways"] as const) if (f[k] === undefined) say(`recipe.md has no ${k}`);
  if (!CATEGORIES.includes(f.category)) say(`no category is called ${f.category}`);
  if (!/^## Good to know$/m.test(r.body)) say("recipe.md has no part called Good to know");
  for (const n of f.goes_well_with ?? []) if (!all.some((x) => x.name === n)) say(`goes well with ${n}, which is no recipe`);
  for (const file of f.files ?? []) if (!existsSync(join(r.dir, file))) say(`${file} is missing`);
  if (f.ways.length > 1) for (const w of f.ways) if (!w.why) say(`nothing says why to choose ${w.way}`);
  for (const w of f.ways) {
    if (!existsSync(join(r.dir, hclOf(w.way)))) {
      say(`${hclOf(w.way)} is missing`);
      continue;
    }
    if (w.way === "installed" && !w.install) say("nothing says how to install it");
    // Two recipes with the same block would clash in one doze.hcl if the block were not the same.
    for (const [text, kind, name] of readFileSync(join(r.dir, hclOf(w.way)), "utf8").matchAll(/^(container|service) "([^"]+)" \{\n[\s\S]*?^\}$/gm)) {
      const key = `${kind} ${name} ${text.match(/^\s+image\s*= "([^"]+)"/m)?.[1] ?? ""}`;
      const seen = blocks.get(key);
      if (seen && seen.text !== text) say(`its ${kind} "${name}" is not the same as in ${seen.of}`);
      blocks.set(key, { of: r.name, text });
    }
  }
  if (f.held) continue;
  if (!existsSync(join(r.dir, "try.ts"))) say("try.ts is missing");
  if (f.picture && !existsSync(join(r.dir, "picture.webp"))) say("picture.webp is missing");
  const last = passed[r.name];
  if (!last) say("never tried");
  else if (last.print !== print(r)) say(`changed since it was tried on ${last.date}`);
}

for (const w of wrong) console.error(w);
console.log(`${all.length} recipes, ${all.filter((r) => r.front.held).length} held back, ${wrong.length} things wrong`);
if (wrong.length) process.exitCode = 1;
