// The picture of a recipe's web page: a real browser, unseen, at double size. Always 16 to 10.
import { join } from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";
import type { Env, Recipe, Try } from "./recipe.ts";

export const SIZE = { width: 1280, height: 800 };

export async function shoot(r: Recipe, t: Try, env: Env): Promise<void> {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: SIZE, deviceScaleFactor: 2, locale: "en-GB", timezoneId: "Europe/Berlin" });
    const clip = (await t.picture!(page, env)) ?? undefined;
    await page.waitForTimeout(800);
    await sharp(await page.screenshot({ animations: "disabled", clip })).webp({ quality: 84 }).toFile(join(r.dir, "picture.webp"));
    console.log("    picture taken");
  } catch (e) {
    await browser.contexts()[0]?.pages()[0]?.screenshot({ path: join(process.env.TMPDIR ?? ".", `failed-${r.name}.png`) });
    throw e;
  } finally {
    await browser.close();
  }
}
