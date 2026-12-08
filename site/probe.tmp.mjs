import { chromium } from "playwright";
const out = "C:/Users/luigi/AppData/Local/Temp/claude/s/757876946878/scratchpad/iter";
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
const p = await ctx.newPage(); const errs = []; p.on("console", m => m.type()==="error" && errs.push(m.text())); p.on("pageerror", e => errs.push(String(e)));
await p.goto("http://127.0.0.1:47614/", { waitUntil: "networkidle" });
for (const fw of ["vue", "svelte", "solid", "vanilla", "react"]) { await p.click(`.mnode[data-fw=${fw}] .mnode-plus`); await p.waitForTimeout(150); }
await p.waitForTimeout(400);
console.log("nodes:", await p.$$eval(".mnode-n", els => els.map(e => e.textContent).join(",")), "core:", await p.textContent(".core-n"), "by:", await p.textContent(".core-by"));
console.log("stored:", await p.evaluate(() => localStorage.getItem("family:memory")));
await p.screenshot({ path: out + "/i-hero.png", clip: { x: 700, y: 60, width: 740, height: 700 } });
await p.click(".sw[data-fw=svelte]"); await p.waitForTimeout(300);
await p.locator("#demo-prefs").scrollIntoViewIfNeeded(); await p.waitForTimeout(1200);
await p.fill("#demo-prefs .input", "Ada"); await p.click("#demo-prefs .swatch[data-accent=orange]"); await p.waitForTimeout(700);
console.log("fw:", await p.evaluate(() => document.documentElement.dataset.fw), "prefs:", await p.evaluate(() => localStorage.getItem("family:prefs")), "head:", await p.textContent("#demo-prefs .run-head"));
await p.locator("#demo-prefs").screenshot({ path: out + "/i-prefs-svelte.png" });
for (const fw of ["vue", "solid", "vanilla", "nuxt", "react"]) {
  await p.evaluate(f => window.ssFramework.set(f), fw); await p.waitForTimeout(900);
  console.log(fw, "->", await p.inputValue("#demo-prefs .input").catch(() => "NO INPUT"), await p.textContent("#demo-prefs .pcard-hi").catch(()=>"-"));
}
await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(800);
console.log("after reload core:", await p.textContent(".core-n"), "badge:", await p.$(".core-badge") ? "yes" : "no", "fw:", await p.evaluate(() => document.documentElement.dataset.fw));
console.log(errs.filter(e => !e.includes("/_u/") && !e.includes("404")).join("\n") || "no errors");
await b.close();
