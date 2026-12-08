// Screenshots of the site, for a look at the design: desktop 1440 and phone
// 402, light and dark. Usage: bun scripts/shots.ts <origin> <outdir> [paths…]
import { chromium } from "playwright";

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
      await page.screenshot({ path: `${name}-full.png`, fullPage: true });
    }
    await ctx.close();
  }
}
await browser.close();
console.log("shots in", out);
