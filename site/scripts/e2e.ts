// The site, checked in a real browser against a running build: every page
// answers 200 under its CSP with no console error, the framework switcher
// works and is remembered, the demos follow each other across two tabs in
// two different frameworks, the five frameworks of the hero share one key,
// and a TTL runs out on time. Then screenshots, desktop and phone, light and
// dark. Usage (with `bun run build && bun run start` on 127.0.0.1; one
// process serves the six sites, and --site names the one to check, the
// family's when absent):
//
//   node scripts/e2e.ts http://127.0.0.1:47613 [--site=vue] [screenshot dir]
import { chromium, type Page } from "playwright";
import { args, target } from "./target.ts";

const asked = args();
const [base = "http://127.0.0.1:47613", shots] = asked.rest;

const FILES = ["/sitemap.xml", "/robots.txt", "/changelog/feed.xml", "/og.png", "/favicon.svg"];

let failures = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "ok  " : "FAIL"}  ${what}`);
  if (!ok) failures++;
};

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("requestfailed", (r) => errors.push(`request failed: ${r.url()}`));
  return errors;
}

// the family's site, or a framework's (--site): the pages and the checks of that site
const t = await target(base, asked.site);
const origin = t.origin;
const PAGES = t.pages;
console.log(`site: ${t.site}, ${PAGES.length} pages`);

const browser = await chromium.launch({ args: t.args });

// ─── every page: 200, a CSP, no error, no CSP violation
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`));
  });
  const page = await ctx.newPage();
  const errors = watch(page);
  for (const path of PAGES) {
    errors.length = 0;
    const res = await page.goto(origin + path, { waitUntil: "networkidle" });
    // the demos load when seen: scroll them in, so they run here too
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    const csp = res?.headers()["content-security-policy"] ?? "";
    check(res?.status() === 200 && csp.includes("script-src") && !csp.includes("unsafe-eval") && errors.length === 0, `${path} 200, CSP without eval, ${errors.length ? errors.join(" | ") : "no errors"}`);
  }
  for (const path of FILES) {
    const res = await t.get(path);
    check(res.status === 200, `${path} ${res.status}`);
  }
  const lost = await t.get("/nothing-here");
  check(lost.status === 404, `/nothing-here ${lost.status}`);
  await ctx.close();
}

// ─── the theme: the system's until chosen, then a cookie the server reads
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  const page = await ctx.newPage();
  const errors = watch(page);
  const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
  await page.goto(origin + "/docs", { waitUntil: "networkidle" });
  const light = await ground();
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === "system", "with no choice made, the theme is the system's");
  await page.emulateMedia({ colorScheme: "dark" });
  const night = await ground();
  check(night !== light, `a dark system is painted dark (${light} -> ${night})`);
  await page.emulateMedia({ colorScheme: "light" });
  await page.click("[data-theme-toggle]");
  await page.waitForTimeout(200);
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === "dark" && (await ground()) === night, "the toggle paints the page dark on a light system");
  check((await page.getAttribute("[data-theme-toggle]", "aria-pressed")) === "true", "the toggle says it is pressed");
  check((await ctx.cookies()).some((c) => c.name === "borgo_theme" && c.value === "dark"), "the choice is kept in the borgo_theme cookie");
  check((await t.get("/docs", { cookie: "borgo_theme=dark" })).text.includes('data-theme="dark"'), "the server writes the chosen theme into the document: no flash");
  await page.goto(origin + "/", { waitUntil: "networkidle" });
  check((await page.evaluate(() => document.documentElement.dataset.theme)) === "dark", "the next page opens in it");
  // a choice made before theme.ts lived in localStorage: carried over once
  await ctx.clearCookies();
  await page.evaluate(() => localStorage.setItem("smart-state-site:theme", JSON.stringify("dark")));
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  check(
    (await ctx.cookies()).some((c) => c.name === "borgo_theme" && c.value === "dark") && (await page.evaluate(() => localStorage.getItem("smart-state-site:theme"))) === null,
    "a theme chosen before the cookie is carried into it",
  );
  check(errors.length === 0, `theme: ${errors.join(" | ") || "no errors"}`);
  await ctx.close();
}

// ─── the page's own script (client/site.js) and its icon
{
  const ctx = await browser.newContext({ viewport: { width: 402, height: 874 } });
  // the origin is http here, where a browser has no clipboard: one that remembers
  await ctx.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text: string) => void (document.documentElement.dataset.copied = text) } }));
  const page = await ctx.newPage();
  const errors = watch(page);
  const icon = t.family ? "/favicon.svg" : `/favicon-${t.site}.svg`;
  for (const path of ["/", "/nothing-here"]) {
    const icons = [...(await t.get(path)).text.matchAll(/<link rel="icon" href="([^"]+)"/g)].map((m) => m[1]);
    check(icons.length === 1 && icons[0] === icon, `${path} names one icon, this site's, from the server: ${icons.join(", ")}`);
  }
  check((await t.get(icon)).status === 200, `${icon} is there`);
  await page.goto(origin + "/docs/getting-started", { waitUntil: "networkidle" });
  await page.click("[data-menu-toggle]");
  check((await page.getAttribute("[data-menu-toggle]", "aria-expanded")) === "true" && (await page.isVisible("#nav-links a")), "the menu opens on a phone");
  await page.keyboard.press("Escape");
  check((await page.getAttribute("[data-menu-toggle]", "aria-expanded")) === "false", "and Escape closes it");
  const block = page.locator(".prose pre.code:visible").first();
  await block.locator(".copy").click();
  const copied = (await page.evaluate(() => document.documentElement.dataset.copied ?? "")).trim();
  check(copied.length > 0 && copied === (await block.locator("code").innerText()).trim(), `a copy button copies its block: ${JSON.stringify(copied.slice(0, 40))}`);
  await page.setViewportSize({ width: 1440, height: 900 });
  const last = page.locator(".prose h2").last();
  await last.evaluate((h) => window.scrollTo(0, h.getBoundingClientRect().top + window.scrollY - 160));
  await page.waitForTimeout(300);
  check((await page.locator(".toc a[aria-current=location]").count()) === 1, "the table of contents says where the reader is");
  await page.goto(origin + "/", { waitUntil: "networkidle" });
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y <= height; y += 500) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(60);
  }
  // the other frameworks' own are not laid out: they are revealed when picked
  const unseen = await page.$$eval("[data-reveal]:not([data-seen])", (els) => els.filter((e) => e.getClientRects().length).length);
  check(unseen === 0, "every section is revealed once it is scrolled to");
  check(errors.length === 0, `the page's script: ${errors.join(" | ") || "no errors"}`);
  await ctx.close();
}

// ─── the switcher: picks, switches the samples, survives a reload
if (t.family) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(origin + "/", { waitUntil: "networkidle" });
  await page.click(".sw[data-fw=svelte]");
  await page.waitForTimeout(200);
  const visible = await page.$eval(".pick-code .fw-pane[data-fw=svelte]", (el) => getComputedStyle(el).display !== "none");
  const hidden = await page.$eval(".pick-code .fw-pane[data-fw=react]", (el) => getComputedStyle(el).display === "none");
  check(visible && hidden, "the switcher shows the Svelte sample and hides React's");
  check((await page.inputValue(".fwpick select")) === "svelte", "the nav picker follows the switcher");
  await page.reload({ waitUntil: "networkidle" });
  check((await page.evaluate(() => document.documentElement.dataset.fw)) === "svelte", "the choice survives a reload, set before the first paint");
  await page.selectOption(".fwpick select", "solid");
  await page.waitForTimeout(200);
  check((await page.getAttribute(".sw[data-fw=solid]", "aria-checked")) === "true", "the nav picker moves the switcher");
  await page.click(".pick-code .ct[data-fw=vue]");
  await page.waitForTimeout(200);
  check((await page.evaluate(() => document.documentElement.dataset.fw)) === "vue", "a code tab picks the framework for the whole site");
  await page.goto(origin + "/nuxt", { waitUntil: "networkidle" });
  await page.goto(origin + "/docs/getting-started", { waitUntil: "networkidle" });
  check((await page.evaluate(() => document.documentElement.dataset.fw)) === "nuxt", "visiting /nuxt picks Nuxt for the pages after it");
  await page.goto(origin + "/docs?fw=solid", { waitUntil: "networkidle" });
  check((await page.evaluate(() => document.documentElement.dataset.fw)) === "solid", "?fw=solid, as the old sites' redirects send it, picks Solid");
  check(errors.length === 0, `switcher: ${errors.join(" | ") || "no errors"}`);
  await ctx.close();
}

// ─── the hero: five frameworks, one key, in one tab, remembered
if (t.family) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = watch(page);
  await page.goto(origin + "/", { waitUntil: "networkidle" });
  await page.waitForSelector(".mnode[data-fw=svelte][data-ready]");
  for (const fw of ["react", "vue", "svelte", "solid", "vanilla"]) {
    await page.click(`.mnode[data-fw=${fw}] .mnode-plus`);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
  const values = await page.$$eval(".mnode-n", (els) => els.map((e) => e.textContent));
  check(values.length === 5 && values.every((v) => v === "5"), `every framework shows 5 after one +1 each: ${values.join(",")}`);
  check((await page.textContent(".core-n")) === "5", "the core shows 5");
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector(".mnode[data-fw=vue][data-ready]");
  check((await page.textContent(".mnode[data-fw=vue] .mnode-n")) === "5" && (await page.$(".core-badge")) !== null, "after a reload: still 5, and marked remembered");
  check(errors.length === 0, `hero: ${errors.join(" | ") || "no errors"}`);
  await ctx.close();
}

// ─── two tabs, two frameworks, one state
if (t.family) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const a = await ctx.newPage();
  const b = await ctx.newPage();
  const errors = [...watch(a), ...watch(b)];
  for (const [page, fw] of [
    [a, "vue"],
    [b, "solid"],
  ] as const) {
    await page.goto(`${origin}/?fw=${fw}`, { waitUntil: "networkidle" });
    await page.locator("#demo-tabs").scrollIntoViewIfNeeded();
    await page.waitForSelector("#demo-tabs .run[data-ready] .tabs-n");
  }
  check(((await a.textContent("#demo-tabs .run-head")) ?? "").includes("Vue") && ((await b.textContent("#demo-tabs .run-head")) ?? "").includes("Solid"), "tab A runs Vue, tab B runs Solid");
  const start = Number(await b.textContent("#demo-tabs .tabs-n"));
  await a.click("#demo-tabs .btn.primary");
  await a.click("#demo-tabs .btn.primary");
  await b.waitForTimeout(400);
  check(Number(await b.textContent("#demo-tabs .tabs-n")) === start + 2, "two +1 in Vue reach Solid in the other tab");
  await b.click("#demo-tabs .btn.ghost");
  await a.waitForTimeout(400);
  check((await a.textContent("#demo-tabs .tabs-n")) === "0", "a reset in Solid reaches Vue");

  // preferences: typed in Svelte, read in React after a reload of the other tab
  await a.evaluate(() => (window as unknown as { ssFramework: { set: (f: string) => void } }).ssFramework.set("svelte"));
  await a.locator("#demo-prefs").scrollIntoViewIfNeeded();
  await a.waitForSelector("#demo-prefs .run[data-runtime=svelte][data-ready] .input");
  await a.fill("#demo-prefs .input", "Ada");
  await a.waitForTimeout(700);
  await b.goto(`${origin}/?fw=react`, { waitUntil: "networkidle" });
  await b.locator("#demo-prefs").scrollIntoViewIfNeeded();
  await b.waitForSelector("#demo-prefs .run[data-runtime=react][data-ready] .input");
  check((await b.inputValue("#demo-prefs .input")) === "Ada", "a name typed in Svelte is there in React, in another tab");

  // a code with a 15 s ttl: shown in both tabs, gone from both on time
  await a.locator("#demo-otp").scrollIntoViewIfNeeded();
  await b.locator("#demo-otp").scrollIntoViewIfNeeded();
  await a.waitForSelector("#demo-otp .run[data-ready] .otp-btns .btn.primary");
  await b.waitForSelector("#demo-otp .run[data-ready] .otp-code");
  await a.click("#demo-otp .otp-btns .btn.primary");
  await b.waitForTimeout(500);
  const code = await a.textContent("#demo-otp .otp-code");
  check(/^\d{6}$/.test(code ?? "") && (await b.textContent("#demo-otp .otp-code")) === code, `the code ${code} is in both tabs`);
  await a.waitForTimeout(15_600);
  check((await a.textContent("#demo-otp .otp-code")) === "––––––" && (await b.textContent("#demo-otp .otp-code")) === "––––––", "15 s later it is gone from both tabs");
  await a.reload({ waitUntil: "networkidle" });
  await a.locator("#demo-otp").scrollIntoViewIfNeeded();
  await a.waitForSelector("#demo-otp .run[data-ready] .otp-code");
  check((await a.evaluate(() => localStorage.getItem("family:otp"))) === null, "and from storage, at the next read");
  check(errors.length === 0, `two tabs: ${errors.join(" | ") || "no errors"}`);
  await ctx.close();
}

// ─── a framework's own site: its frame, its colour, its address, its demos
if (!t.family) {
  const SHOWN: Record<string, string> = { react: "React", vue: "Vue", nuxt: "Nuxt", solid: "Solid", svelte: "Svelte" };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const a = await ctx.newPage();
  const b = await ctx.newPage();
  const errors = [...watch(a), ...watch(b)];
  await a.goto(origin + "/", { waitUntil: "networkidle" });
  const host = `${t.site}-smart-state.luigimicca.com`;
  check((await a.getAttribute('link[rel="canonical"]', "href")) === `https://${host}/`, `the canonical address is on ${host}`);
  check((await a.getAttribute('meta[property="og:image"]', "content")) === `https://${host}/og.png`, "the social card is this site's own");
  const bar = await a.$$eval(".famibar a", (els) => els.map((e) => (e as HTMLAnchorElement).getAttribute("href")));
  check(
    bar.includes("https://smart-state.luigimicca.com/") && ["react", "vue", "nuxt", "solid", "svelte"].filter((s) => s !== t.site).every((s) => bar.includes(`https://${s}-smart-state.luigimicca.com/`)),
    `the family bar links the family's site and the four siblings: ${bar.length} links`,
  );
  check((await a.getAttribute(`.famibar a[data-fw=${t.site}]`, "aria-current")) === "true", "the family bar marks this site");
  check((await a.getAttribute(".child-site", "data-page-fw")) === t.site, `the frame wears ${t.site}'s colour from the HTML`);
  check((await a.$(".fwpick")) === null && (await a.$(".switcher")) === null, "no framework picker: the site is one framework's");
  const moved = await t.get("/vue");
  check(moved.status === 301 && /smart-state\.luigimicca\.com/.test(moved.headers.location ?? ""), `/vue leads to a site of the family (${moved.status} ${moved.headers.location})`);
  const llms = await t.get("/llms.txt");
  check(llms.status === 200 && llms.text.includes(`https://${host}/docs/`), "llms.txt names this site's pages");
  const counter = await a.getAttribute('script[src="/_u/script.js"]', "data-domains");
  check(counter === host, `the visit counter is this site's own (${counter})`);

  // the demos run this site's framework; one number in two tabs
  for (const page of [a, b]) {
    if (page === b) await b.goto(origin + "/", { waitUntil: "networkidle" });
    await page.locator("#demo-tabs").scrollIntoViewIfNeeded();
    await page.waitForSelector("#demo-tabs .run[data-ready] .tabs-n");
  }
  check(((await a.textContent("#demo-tabs .run-head")) ?? "").includes(SHOWN[t.site]!), `the demo runs ${SHOWN[t.site]}`);
  const start = Number(await b.textContent("#demo-tabs .tabs-n"));
  await a.click("#demo-tabs .btn.primary");
  await a.click("#demo-tabs .btn.primary");
  await b.waitForTimeout(400);
  check(Number(await b.textContent("#demo-tabs .tabs-n")) === start + 2, "two +1 in one tab reach the other");
  await b.click("#demo-tabs .btn.ghost");
  await a.waitForTimeout(400);
  check((await a.textContent("#demo-tabs .tabs-n")) === "0", "a reset in the other reaches the first");

  // a name typed, there after a reload
  await a.locator("#demo-prefs").scrollIntoViewIfNeeded();
  await a.waitForSelector("#demo-prefs .run[data-ready] .input");
  await a.fill("#demo-prefs .input", "Ada");
  await a.waitForTimeout(700);
  await a.reload({ waitUntil: "networkidle" });
  await a.locator("#demo-prefs").scrollIntoViewIfNeeded();
  await a.waitForSelector("#demo-prefs .run[data-ready] .input");
  check((await a.inputValue("#demo-prefs .input")) === "Ada", "a name typed is there after a reload");

  // a code with a 15 s ttl, gone on time
  await a.locator("#demo-otp").scrollIntoViewIfNeeded();
  await a.waitForSelector("#demo-otp .run[data-ready] .otp-btns .btn.primary");
  await a.click("#demo-otp .otp-btns .btn.primary");
  await a.waitForTimeout(300);
  check(/^\d{6}$/.test((await a.textContent("#demo-otp .otp-code")) ?? ""), "a code is shown");
  await a.waitForTimeout(15_600);
  check((await a.textContent("#demo-otp .otp-code")) === "––––––", "15 s later it is gone");

  // the guide: every page in the sidebar, and its links lead somewhere
  await a.goto(origin + "/docs/getting-started", { waitUntil: "networkidle" });
  const side = await a.$$eval(".doc-side a", (els) => els.map((e) => (e as HTMLAnchorElement).getAttribute("href")!));
  check(side.length > 5 && side.every((h) => PAGES.includes(h)), `the guide's ${side.length} pages are all in the sitemap`);
  check(errors.length === 0, `${t.site} site: ${errors.join(" | ") || "no errors"}`);
  await ctx.close();
}

// ─── screenshots
if (shots) {
  for (const [w, h, label] of [
    [1440, 900, "desktop-1440"],
    [402, 874, "mobile-402"],
  ] as const) {
    for (const theme of ["light", "dark"] as const) {
      const ctx = await browser.newContext({
        viewport: { width: w, height: h },
        deviceScaleFactor: w < 700 ? 3 : 1,
        colorScheme: theme,
        reducedMotion: "reduce",
      });
      const page = await ctx.newPage();
      // a hero with something in it
      await page.goto(origin + "/", { waitUntil: "networkidle" });
      await page.evaluate(() => {
        localStorage.setItem("family:memory", JSON.stringify({ __vss: 1, value: JSON.stringify({ n: 12, by: "svelte", at: Date.now() - 90_000 }), v: 1 }));
        localStorage.setItem("family:prefs", JSON.stringify({ __vss: 1, value: JSON.stringify({ accent: "green", name: "Ada" }), v: 1 }));
      });
      const paths = t.family
        ? []
        : ([
            ["/", `${t.site}-home`],
            ["/docs/getting-started", `${t.site}-docs`],
            ["/examples", `${t.site}-examples`],
            ["/changelog", `${t.site}-changelog`],
          ] as const);
      for (const [path, name] of paths) {
        await page.goto(origin + path, { waitUntil: "networkidle" });
        await page.waitForTimeout(700);
        await page.screenshot({ path: `${shots}/${name}-${label}-${theme}.png` });
      }
      if (!t.family) {
        await ctx.close();
        continue;
      }
      for (const [path, name] of [
        ["/", "home"],
        ["/?fw=svelte", "home-svelte"],
        ["/vue", "vue"],
        ["/solid", "solid"],
        ["/docs/getting-started?fw=react", "docs"],
        ["/migrate", "migrate"],
        ["/changelog", "changelog"],
      ] as const) {
        await page.goto(origin + path, { waitUntil: "networkidle" });
        await page.waitForTimeout(700);
        await page.screenshot({ path: `${shots}/${name}-${label}-${theme}.png` });
        if (name === "home" || name === "vue") {
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          await page.waitForTimeout(800);
          await page.screenshot({ path: `${shots}/${name}-${label}-${theme}-full.png`, fullPage: true });
        }
      }
      await ctx.close();
    }
  }
  console.log(`screenshots in ${shots}`);
}

await browser.close();
console.log(failures ? `${failures} failed` : "all passed");
process.exit(failures ? 1 : 0);
