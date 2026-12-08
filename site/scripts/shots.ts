// Screenshots of the site, for a look at the design: desktop 1440 and phone
// 402, light and dark. Usage: bun scripts/shots.ts <origin> <outdir> [paths…]
import { chromium, type Page } from "playwright";

/** Scroll the whole page in steps, so every reveal-on-scroll section has shown, then back to the top. */
async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const step = await page.evaluate(() => window.innerHeight * 0.7);
  for (let y = 0; y < height; y += step) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
}


const [origin = "http://127.0.0.1:47613", out = ".", ...paths] = process.argv.slice(2);
const pages = paths.length ? paths : ["/"];
const browser = await chromium.launch();
for (const [w, h, label] of [
  [1440, 900, "desktop"],
  [402, 874, "mobile"],
] as const) {
  for (const theme of ["light", "dark"] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: label === "mobile" ? 2 : 1, colorScheme: theme, reducedMotion: "reduce" });
    const page = await ctx.newPage();
    for (const path of pages) {
      await page.goto(origin + path, { waitUntil: "networkidle" });
      await page.waitForTimeout(600);
      const name = `${out}/${(path === "/" ? "home" : path.slice(1).replace(/\//g, "-"))}-${label}-${theme}`;
      await page.screenshot({ path: `${name}-fold.png` });
      // the demos hydrate when they come into view: bring each in and wait
      // for it, so the full-page shot shows them running
      const runs = page.locator(".run");
      for (let i = 0; i < (await runs.count()); i++) {
        await runs.nth(i).scrollIntoViewIfNeeded();
        await runs.nth(i).locator("xpath=self::*[@data-ready]").waitFor({ timeout: 15_000 });
      }
      await scrollThrough(page);
      await page.screenshot({ path: `${name}-full.png`, fullPage: true });
    }
    await ctx.close();
  }
}
await browser.close();
console.log("shots in", out);
