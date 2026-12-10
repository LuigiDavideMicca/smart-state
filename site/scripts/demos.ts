// Every live demo mounts, in every framework the reader can pick, on the home
// page and on the framework's own page: desktop and phone, light and dark,
// with no console error. The demos hydrate when scrolled into view, so each
// one is scrolled to and waited for. Then full-page screenshots, taken once
// every demo on the page is up. Usage (with the site running on 127.0.0.1):
//
//   node scripts/demos.ts http://127.0.0.1:47613 [--site=vue] [screenshot dir]
import { chromium, type Page } from "playwright";
import { args, target } from "./target.ts";

const asked = args();
const [base = "http://127.0.0.1:47613", shots] = asked.rest;
const FRAMEWORKS = ["react", "vue", "nuxt", "solid", "svelte", "vanilla"] as const;
const RUNTIME: Record<(typeof FRAMEWORKS)[number], string> = {
  react: "react",
  vue: "vue",
  nuxt: "vue",
  solid: "solid",
  svelte: "svelte",
  vanilla: "vanilla",
};
const VIEWPORTS = [
  { name: "desktop-1440", width: 1440, height: 900, scale: 1 },
  { name: "mobile-402", width: 402, height: 874, scale: 2 },
] as const;

let failures = 0;
let checks = 0;
const check = (ok: boolean, what: string) => {
  checks++;
  if (!ok) {
    failures++;
    console.log(`FAIL  ${what}`);
  }
};

/** Scroll every demo into view and wait for each to mount; returns how many there were. */
async function mountAll(page: Page, fw: (typeof FRAMEWORKS)[number], where: string): Promise<number> {
  const runs = page.locator(".run");
  const count = await runs.count();
  for (let i = 0; i < count; i++) {
    const run = runs.nth(i);
    await run.scrollIntoViewIfNeeded();
    const what = `${where}: demo ${i + 1}/${count}`;
    try {
      await run.locator("xpath=self::*[@data-ready]").waitFor({ timeout: 15_000 });
    } catch {
      check(false, `${what} never mounted`);
      continue;
    }
    check((await run.getAttribute("data-runtime")) === RUNTIME[fw], `${what} runs ${RUNTIME[fw]}`);
    const controls = await run.locator(".run-stage").locator("button, input, select, textarea").count();
    check(controls > 0, `${what} has controls (${controls})`);
    const text = (await run.locator(".run-stage").innerText()).trim();
    check(text.length > 0 && !/loading/i.test(text), `${what} shows its content`);
    check(!(await run.innerText()).includes("Loading the demo"), `${what} left its loading state`);
  }
  return count;
}

/** The page must not scroll sideways: nothing wider than the viewport. */
async function noSideScroll(page: Page, where: string) {
  const { scroll, client } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  check(scroll <= client, `${where}: no sideways scroll (${scroll} > ${client})`);
}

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

// a framework's own site has its framework's demos, on its home page only
const t = await target(base, asked.site);
const origin = t.origin;
const PICKS = t.family ? FRAMEWORKS : FRAMEWORKS.filter((fw) => fw === t.site);
const pathsOf = (fw: string) => (t.family ? ["/", `/${fw}`] : ["/"]);
console.log(`site: ${t.site}`);

const browser = await chromium.launch({ args: t.args });
for (const viewport of VIEWPORTS) {
  for (const theme of ["light", "dark"] as const) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: viewport.scale,
      colorScheme: theme,
      hasTouch: viewport.name.startsWith("mobile"),
      isMobile: viewport.name.startsWith("mobile"),
    });
    for (const fw of PICKS) {
      for (const path of pathsOf(fw)) {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        page.on("pageerror", (e) => errors.push(String(e)));
        const url = `${origin}${path}${path === "/" && t.family ? `?fw=${fw}` : ""}`;
        const where = `${viewport.name} ${theme} ${fw} ${path}`;
        const response = await page.goto(url, { waitUntil: "networkidle" });
        check(response?.status() === 200, `${where}: 200`);
        const count = await mountAll(page, fw, where);
        check(count > 0, `${where}: has demos`);
        await page.waitForTimeout(300);
        await noSideScroll(page, where);
        check(errors.length === 0, `${where}: console clean${errors.length ? `: ${errors.join(" | ")}` : ""}`);
        if (shots && (!t.family || fw === "react" || fw === "svelte")) {
          const name = !t.family ? `${t.site}-home` : path === "/" ? `home${fw === "react" ? "" : `-${fw}`}` : fw;
          await scrollThrough(page);
          await page.screenshot({ path: `${shots}/${name}-${viewport.name}-${theme}-full.png`, fullPage: true });
        }
        await page.close();
      }
    }
    await context.close();
  }
}
await browser.close();
console.log(`${checks - failures}/${checks} demo checks passed`);
if (failures) process.exit(1);
