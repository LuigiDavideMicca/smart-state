// Screenshots of each section of a page, one image each: a long page at a
// size worth looking at. Usage: node scripts/sections.ts <url> <outdir> <prefix> [width] [theme]
import { chromium } from "playwright";

const [url, out, prefix, width = "1440", theme = "dark"] = process.argv.slice(2);
const mobile = Number(width) < 700;
const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width: Number(width), height: mobile ? 874 : 900 },
  deviceScaleFactor: mobile ? 2 : 1,
  colorScheme: theme as "light" | "dark",
  // every section shown at once: the reveal on scroll waits for nothing
  reducedMotion: "reduce",
});
const page = await ctx.newPage();
const errors: string[] = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(url!, { waitUntil: "networkidle" });
const sections = await page.$$("main > section, main.doc-main, .doc, .changelog, footer");
let i = 0;
for (const s of sections) {
  await s.scrollIntoViewIfNeeded();
  await page.waitForTimeout(700);
  const box = await s.boundingBox();
  if (!box || box.height < 20) continue;
  await s.screenshot({ path: `${out}/${prefix}-${String(++i).padStart(2, "0")}.png` });
}
console.log(`${i} sections`, errors.length ? `errors:\n${errors.join("\n")}` : "no errors");
await browser.close();
