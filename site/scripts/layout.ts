// The layout on a phone (360, 393 and 430 wide, touch, light and dark): the
// page never scrolls sideways, nothing sticks out past the screen's edge, a
// code block scrolls inside itself only, and its copy button never covers the
// code. Every page, every framework picked, scrolled from the top to the
// bottom: sections reveal as they are reached, and an overflow can start
// only then (the comparison table's hidden labels did, on the old sites).
//
// "Sticks out" is about what shows: an element clipped by an ancestor that
// really clips it (one on its containing-block chain, so an absolute box
// inside a static scroller does not count as clipped) is fine. The body's own
// overflow does not count: iOS lets the page be dragged sideways anyway.
//
//   node scripts/layout.ts http://127.0.0.1:47613 [--site=vue] [--pages=home,docs/getting-started]
import { chromium, type Page } from "playwright";
import { args, target } from "./target.ts";

const asked = args();
const [base = "http://127.0.0.1:47613"] = asked.rest;
const FRAMEWORKS = ["react", "vue", "nuxt", "solid", "svelte", "vanilla"];
const HEIGHT = 852;
let failures = 0;
let checks = 0;

// the page's width past the screen, in px (0 when it fits)
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// everything visible past an edge, and the code-block checks
const inspect = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const vw = document.documentElement.clientWidth;
    const containsLike = (cs: CSSStyleDeclaration) =>
      cs.transform !== "none" ||
      cs.perspective !== "none" ||
      cs.filter !== "none" ||
      /paint|layout|strict|content/.test(cs.contain) ||
      /transform|perspective|filter/.test(cs.willChange);
    // the horizontal span of el that shows, after every ancestor that clips it
    const shown = (el: Element): [number, number] => {
      const r = el.getBoundingClientRect();
      let [left, right] = [r.left, r.right];
      let pos = getComputedStyle(el).position;
      for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        // only the element's containing block (and its own chain) clips it
        const block = pos === "fixed" ? containsLike(cs) : pos === "absolute" ? cs.position !== "static" || containsLike(cs) : true;
        if (!block) continue;
        if (cs.overflowX !== "visible") {
          const pr = p.getBoundingClientRect();
          left = Math.max(left, pr.left);
          right = Math.min(right, pr.right);
        }
        pos = cs.position;
      }
      return [left, right];
    };
    const name = (el: Element) => {
      const cls = typeof (el as HTMLElement).className === "string" ? (el as HTMLElement).className : "";
      return el.tagName.toLowerCase() + cls.trim().split(/\s+/).filter(Boolean).slice(0, 3).map((c) => "." + c).join("");
    };
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if ((r.width === 0 && r.height === 0) || (r.right <= vw + 1 && r.left >= -1)) continue;
      const [left, right] = shown(el);
      if (right <= left) continue;
      if (right > vw + 1) out.push(`${name(el)} ends at ${Math.round(right)}`);
      else if (left < -1) out.push(`${name(el)} starts at ${Math.round(left)}`);
    }
    // code blocks: the copy button above the code
    for (const pre of document.querySelectorAll<HTMLElement>("pre.code")) {
      if (!pre.offsetParent) continue;
      const holder = pre.closest(".fw-pane, .code-plain") ?? pre;
      const copy = holder.querySelector<HTMLElement>(".copy");
      const code = pre.querySelector("code");
      if (!copy || !code || getComputedStyle(copy).opacity === "0") continue;
      const range = document.createRange();
      range.selectNodeContents(code);
      const first = range.getClientRects()[0];
      const c = copy.getBoundingClientRect();
      if (first && first.top < c.bottom - 1 && first.right > c.left) out.push(`copy button covers the code (${(code.textContent ?? "").slice(0, 30)}…)`);
    }
    return out;
  });

// the reader's pick, as the picker makes it: the islands' state, and the
// attribute the samples switch on
const pick = (page: Page, fw: string) =>
  page.evaluate((fw) => {
    const w = window as unknown as { ssFramework?: { set: (fw: string) => void } };
    w.ssFramework?.set(fw);
    document.documentElement.dataset.fw = fw;
  }, fw);

// a framework's own site: its own pages, in its own framework only
const t = await target(base, asked.site);
const origin = t.origin;
const PAGES = asked.pages ?? t.pages;
console.log(`site: ${t.site}, ${PAGES.length} pages`);

const browser = await chromium.launch({ args: t.args });
for (const width of [360, 393, 430]) {
  for (const theme of ["light", "dark"] as const) {
    const context = await browser.newContext({ viewport: { width, height: HEIGHT }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: theme });
    const page = await context.newPage();
    for (const path of PAGES) {
      await page.goto(origin + path, { waitUntil: "networkidle" });
      const problems = new Set<string>();
      // top to bottom, most of a screen at a time: the width after every step
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y <= height; y += Math.round(HEIGHT * 0.6)) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        await page.waitForTimeout(60);
        const over = await overflow(page);
        if (over > 0) {
          problems.add(`page scrolls ${over}px sideways from y=${y}`);
          break;
        }
      }
      // every section revealed and its motion over: then every framework
      await page.waitForTimeout(800);
      const own = path.split("/")[1];
      for (const fw of !t.family ? [t.site] : FRAMEWORKS.includes(own) ? [own] : FRAMEWORKS) {
        await pick(page, fw);
        await page.waitForTimeout(100);
        const over = await overflow(page);
        if (over > 0) problems.add(`page scrolls ${over}px sideways (${fw})`);
        for (const p of await inspect(page)) problems.add(`${p} (${fw})`);
      }
      checks++;
      if (problems.size) {
        failures++;
        console.log(`FAIL  ${width} ${theme} ${path}: ${[...problems].slice(0, 8).join("; ")}`);
      }
    }
    await context.close();
  }
}
await browser.close();
console.log(`${checks - failures}/${checks} page layouts pass`);
if (failures) process.exit(1);
