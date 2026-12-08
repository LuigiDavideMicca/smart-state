// The layout on a phone (402 and 390 wide, touch): the page never scrolls
// sideways, nothing sticks out past the screen's edge, a code block scrolls
// inside itself only, and its copy button never covers the code. Every page.
//
//   node scripts/layout.ts http://127.0.0.1:47613
import { chromium } from "playwright";
import { PAGES } from "./pages.ts";

const [origin = "http://127.0.0.1:47613"] = process.argv.slice(2);
let failures = 0;
let checks = 0;
const browser = await chromium.launch();
for (const width of [402, 390]) {
  for (const theme of ["light", "dark"] as const) {
    const context = await browser.newContext({ viewport: { width, height: 874 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme });
    const page = await context.newPage();
    for (const path of PAGES) {
      await page.goto(origin + path, { waitUntil: "networkidle" });
      const problems = await page.evaluate(() => {
        const out: string[] = [];
        const vw = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > vw) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
        // anything visible past the right edge, unless an ancestor scrolls or clips it
        const clipped = (el: Element): boolean => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const o = getComputedStyle(p).overflowX;
            if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true;
          }
          return false;
        };
        for (const el of document.body.querySelectorAll("*")) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === "hidden") continue;
          if (r.right > vw + 1 && !clipped(el)) out.push(`${el.tagName.toLowerCase()}.${(el as HTMLElement).className || ""} ends at ${Math.round(r.right)}`);
        }
        // code blocks: inside the screen, and the copy button above the code
        for (const pre of document.querySelectorAll<HTMLElement>("pre.code")) {
          if (!pre.offsetParent) continue;
          const r = pre.getBoundingClientRect();
          if (r.right > vw + 1 && !clipped(pre)) out.push(`pre.code ends at ${Math.round(r.right)}`);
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
        return [...new Set(out)].slice(0, 6);
      });
      checks++;
      if (problems.length) {
        failures++;
        console.log(`FAIL  ${width} ${theme} ${path}: ${problems.join("; ")}`);
      }
    }
    await context.close();
  }
}
await browser.close();
console.log(`${checks - failures}/${checks} page layouts pass`);
if (failures) process.exit(1);
