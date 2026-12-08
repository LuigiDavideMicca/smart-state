// build-time content generator: reads the guide in docs/, the package's own
// CHANGELOG.md and package.json, and the code samples of the demos, and
// writes content.gen.ts, the one module the pages import. Deterministic: the
// same sources give the same bytes, and the file is only rewritten when it
// differs. Every link the guide makes inside the site is checked, and one
// that leads nowhere fails the build.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import { Marked, type Tokens } from "marked";
import { SNIPPETS } from "../lib/snippets";

const siteDir = join(import.meta.dir, "..");
const repoDir = join(siteDir, "..");

// the guide, in reading order, cut into groups for the sidebar
export const DOCS: Array<{ slug: string; title: string; description: string; group: string }> = [
  { slug: "getting-started", group: "Start", title: "Getting started", description: "Install vue-smart-state, write your first state, and make it remember." },
  { slug: "persistence", group: "Start", title: "Persistence and storage", description: "Storage keys, localStorage and sessionStorage, serializers, defaults for new fields, reset and clear, and one state per key in a tab." },
  { slug: "ttl", group: "Features", title: "TTL and expiry", description: "Values that expire on their own, in every open tab and in storage, counted from the last write." },
  { slug: "validation-and-migrations", group: "Features", title: "Validation and migrations", description: "Standard Schema validation, versioned migrations and values left by a newer release: storage is untrusted input." },
  { slug: "cookies-and-ssr", group: "Features", title: "Cookies, SSR and Nuxt", description: "Server rendering without mismatches, cookie storage, and readSmartCookie, which renders the stored value from the first byte." },
  { slug: "cross-tab-sync", group: "Features", title: "Cross-tab sync", description: "Keep a state the same in every tab, over the storage event or a BroadcastChannel." },
  { slug: "debounce-and-flush", group: "Features", title: "Debounce and flush", description: "Write storage once the typing pauses, and never lose the last keystroke." },
  { slug: "reactive-key", group: "Features", title: "A key that changes", description: "A storageKey that is a ref, a computed or a getter: state per user or per document, following the key." },
  { slug: "options-api", group: "Features", title: "The Options API plugin", description: "SmartStatePlugin, and this.$useSmartState in components written with the Options API." },
  { slug: "typescript", group: "Reference", title: "TypeScript", description: "Inference, annotating wide values, schemas that must match the state, and the exported types." },
  { slug: "api", group: "Reference", title: "API reference", description: "Every export, every option and every type of vue-smart-state." },
];

export type TocEntry = { id: string; text: string; depth: 2 | 3 };
export type DocPage = { slug: string; title: string; description: string; group: string; minutes: number; html: string; toc: TocEntry[] };
export type Release = { version: string; date: string; url: string; html: string; summary: string };

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("json", json);
// the script of a .vue block is highlighted through xml, as javascript
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("xml", xml);
const LANGUAGE: Record<string, string> = { bash: "bash", sh: "bash", json: "json", js: "javascript", ts: "typescript", typescript: "typescript", html: "xml", vue: "xml" };

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

/** a highlighted block of code, the same markup in the guide and on the home page */
export function highlight(code: string, lang: string): string {
  const language = LANGUAGE[lang];
  const body = language ? hljs.highlight(code.replace(/\n$/, ""), { language }).value : escapeHtml(code.replace(/\n$/, ""));
  return `<pre class="code" data-lang="${escapeHtml(lang || "text")}"><code>${body}</code></pre>`;
}

/** github-slugger: the ids GitHub gives headings */
function slugger(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text) => {
    const base = text
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, "")
      .replace(/ /g, "-");
    let id = base;
    let n = seen.get(base) ?? 0;
    while (seen.has(id)) id = `${base}-${++n}`;
    seen.set(base, n);
    seen.set(id, seen.get(id) ?? 0);
    return id;
  };
}

const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

function render(markdown: string, links: Array<{ from: string; href: string }>, from: string) {
  const slug = slugger();
  const toc: TocEntry[] = [];
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, token: Tokens.Heading) {
        const inner = this.parser.parseInline(token.tokens as Tokens.Generic[]);
        const text = plain(inner);
        const id = slug(text);
        if (token.depth === 2 || token.depth === 3) toc.push({ id, text, depth: token.depth });
        return `<h${token.depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inner}</h${token.depth}>\n`;
      },
      code(token: Tokens.Code) {
        return highlight(token.text, (token.lang ?? "").split(/\s/)[0] ?? "");
      },
      link(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, token: Tokens.Link) {
        const inner = this.parser.parseInline(token.tokens as Tokens.Generic[]);
        const href = token.href;
        if (/^https?:/.test(href)) return `<a href="${escapeHtml(href)}" rel="noopener">${inner}</a>`;
        links.push({ from, href });
        return `<a href="${escapeHtml(href)}">${inner}</a>`;
      },
      table(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, token: Tokens.Table) {
        const cell = (c: Tokens.TableCell, tag: "th" | "td", i: number) => {
          const align = token.align[i];
          return `<${tag}${align ? ` style="text-align:${align}"` : ""}>${this.parser.parseInline(c.tokens as Tokens.Generic[])}</${tag}>`;
        };
        const head = `<tr>${token.header.map((c, i) => cell(c, "th", i)).join("")}</tr>`;
        const rows = token.rows.map((r) => `<tr>${r.map((c, i) => cell(c, "td", i)).join("")}</tr>`).join("");
        return `<div class="table"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>\n`;
      },
    },
  });
  const html = marked.parse(markdown, { async: false }) as string;
  return { html, toc, ids: new Set(toc.map((t) => t.id)), allIds: [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]) };
}

// the guide
const links: Array<{ from: string; href: string }> = [];
const anchors = new Map<string, Set<string>>();
const docs: DocPage[] = DOCS.map((d) => {
  const source = read(join(siteDir, "docs", `${d.slug}.md`));
  const out = render(source, links, d.slug);
  anchors.set(`/docs/${d.slug}`, new Set(out.allIds));
  const words = plain(out.html).split(/\s+/).length;
  return { ...d, minutes: Math.max(1, Math.round(words / 220)), html: out.html, toc: out.toc };
});

// every link inside the site leads somewhere: a page of the guide and, if
// it names one, a heading of it, or one of the site's own pages
const PAGES = new Set(["/", "/docs", "/changelog"]);
const HOME_ANCHORS = new Set(["family", "demos", "compare", "features", "demo-prefs", "demo-sync", "demo-ttl", "demo-draft", "demo-migrate", "demo-key"]);
const broken: string[] = [];
for (const { from, href } of links) {
  const [path = "", hash] = href.split("#");
  const target = path === "" ? `/docs/${from}` : path;
  if (target === "/" && hash && HOME_ANCHORS.has(hash)) continue;
  if (PAGES.has(target) && !hash) continue;
  const ids = anchors.get(target);
  if (!ids) broken.push(`${from}.md -> ${href} (no such page)`);
  else if (hash && !ids.has(hash)) broken.push(`${from}.md -> ${href} (no such heading)`);
}
if (broken.length) {
  console.error(`broken links in the guide:\n  ${broken.join("\n  ")}`);
  process.exit(1);
}

// the changelog, newest first, as release-please writes it
const changelog = read(join(repoDir, "CHANGELOG.md"));
const releases: Release[] = [];
for (const part of changelog.split(/^## /m).slice(1)) {
  const [head = "", ...rest] = part.split("\n");
  const m = head.match(/^\[([^\]]+)\]\(([^)]+)\)\s*\((\d{4}-\d{2}-\d{2})\)/);
  if (!m) continue;
  const body = rest
    .join("\n")
    .replace(/^### /gm, "#### ")
    .trim();
  const out = render(body, [], "changelog");
  // commit links are the hash in brackets: shown short, as a reference
  const html = out.html.replace(/\(<a href="(https:\/\/github\.com\/[^"]+\/commit\/[0-9a-f]+)" rel="noopener">([0-9a-f]{7})<\/a>\)/g, '<a class="sha" href="$1" rel="noopener">$2</a>');
  const items = [...body.matchAll(/^\* (.+?) \(\[/gm)].map((x) => x[1] ?? "");
  releases.push({
    version: m[1] ?? "",
    url: m[2] ?? "",
    date: m[3] ?? "",
    html,
    summary: items.slice(0, 3).join("; ") + (items.length > 3 ? `; and ${items.length - 3} more` : ""),
  });
}
if (!releases.length) {
  console.error("CHANGELOG.md: no release found");
  process.exit(1);
}

const pkg = JSON.parse(read(join(repoDir, "package.json"))) as { version: string };

// the samples the home page shows next to its demos, highlighted once here
const snippets = Object.fromEntries(Object.entries(SNIPPETS).map(([name, s]) => [name, highlight(s.code.trim(), s.lang)]));

const content = {
  version: pkg.version,
  docs,
  docGroups: [...new Set(DOCS.map((d) => d.group))].map((name) => ({ name, slugs: DOCS.filter((d) => d.group === name).map((d) => d.slug) })),
  releases,
  snippets,
};

const out =
  "// generated by scripts/content.ts from docs/, ../CHANGELOG.md and ../package.json: do not edit\n" +
  "export type TocEntry = { id: string; text: string; depth: 2 | 3 };\n" +
  "export type DocPage = { slug: string; title: string; description: string; group: string; minutes: number; html: string; toc: TocEntry[] };\n" +
  "export type Release = { version: string; date: string; url: string; html: string; summary: string };\n" +
  `export const version: string = ${JSON.stringify(content.version)};\n` +
  `export const docs: DocPage[] = ${JSON.stringify(content.docs)};\n` +
  `export const docGroups: { name: string; slugs: string[] }[] = ${JSON.stringify(content.docGroups)};\n` +
  `export const releases: Release[] = ${JSON.stringify(content.releases)};\n` +
  `export const snippets: Record<${Object.keys(SNIPPETS)
    .map((k) => JSON.stringify(k))
    .join(" | ")}, string> = ${JSON.stringify(content.snippets)};\n`;

const target = join(siteDir, "content.gen.ts");
if (!existsSync(target) || read(target) !== out) writeFileSync(target, out);
console.log(`  content: ${docs.length} guide pages, ${releases.length} releases, ${Object.keys(snippets).length} samples, vue-smart-state ${content.version}`);
