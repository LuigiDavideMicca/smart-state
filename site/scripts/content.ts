// build-time content generator: reads the guide in docs/, the packages'
// CHANGELOG.md and versions, the code samples (lib/snippets.ts), and measures
// each adapter's size, and writes content.gen.ts, the one module the pages
// import. Deterministic: the same sources give the same bytes, and the file
// is only rewritten when it differs. Every link the guide makes inside the
// site is checked, and one that leads nowhere fails the build.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import diff from "highlight.js/lib/languages/diff";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import { Marked, type Tokens } from "marked";
import type { SiteCopy } from "../lib/copy";
import { SAMPLES, langOf } from "../lib/snippets";
import { CHILD_IDS, type ChildId, type SiteId } from "../sites";
import { copy as reactCopy } from "../sites/react/copy";
import { copy as vueCopy } from "../sites/vue/copy";
import { copy as nuxtCopy } from "../sites/nuxt/copy";
import { copy as solidCopy } from "../sites/solid/copy";
import { copy as svelteCopy } from "../sites/svelte/copy";
import { FWS, NAMES, type Fw } from "../widgets/shared";

const COPY: Record<ChildId, SiteCopy> = { react: reactCopy, vue: vueCopy, nuxt: nuxtCopy, solid: solidCopy, svelte: svelteCopy };

const siteDir = join(import.meta.dir, "..");
const repoDir = join(siteDir, "..");
const packagesDir = join(repoDir, "packages");

type Doc = { slug: string; title: string; description: string; group: string };

// the guide, in reading order, cut into groups for the sidebar
export const DOCS: Doc[] = [
  { slug: "getting-started", group: "Start", title: "Getting started", description: "Install the package for your framework, write a first state, and make it remember." },
  { slug: "persistence", group: "Start", title: "Persistence and storage", description: "Storage keys, localStorage and sessionStorage, custom backends, serializers and state shared by key." },
  { slug: "one-memory", group: "Start", title: "One memory, every framework", description: "The format every package writes, and React, Vue, Solid, Svelte and vanilla code sharing one key." },
  { slug: "ttl", group: "Features", title: "TTL and expiry", description: "Values that expire on their own, in every open tab and in storage, counted from the last write." },
  { slug: "validation-and-migrations", group: "Features", title: "Validation and migrations", description: "Standard Schema validation, versioned migrations and defaults for new fields: storage is untrusted input." },
  { slug: "cookies-and-ssr", group: "Features", title: "Cookies and SSR", description: "Server rendering without mismatches, and cookies that let the server render the stored value from the first byte." },
  { slug: "cross-tab-sync", group: "Features", title: "Cross-tab sync", description: "Keep a state the same in every tab, over the storage event or a BroadcastChannel." },
  { slug: "debounce-and-flush", group: "Features", title: "Debounce and flush", description: "Write storage once the typing pauses, and never lose the last keystroke." },
  { slug: "selectors", group: "Features", title: "Slices and selectors", description: "Follow a slice of a keyed state and update only when it changes." },
  { slug: "async-storage", group: "Features", title: "Async storage and IndexedDB", description: "IndexedDB, AsyncStorage or a server as storage: what changes when the value arrives later." },
  { slug: "hydration", group: "Features", title: "Hydration status", description: "hydrated(), onHydrated() and rehydrate(), and useSmartHydrated in React: know when the stored value arrived." },
  { slug: "serializers", group: "Features", title: "Serializers and partialize", description: "Dates, Maps, Sets and BigInts with richJson, and persisting only part of a value." },
  { slug: "encryption", group: "Features", title: "Encryption", description: "AES-GCM over WebCrypto as a serializer, and what it does and does not protect." },
  { slug: "devtools", group: "Features", title: "Devtools", description: "Every keyed state in the Redux DevTools extension, with time travel." },
  { slug: "outside-react", group: "Features", title: "By key, from anywhere", description: "Read, write, reset, clear and listen to keyed state outside components, and what happens to a key's memory." },
  { slug: "stability", group: "Reference", title: "Stability and versioning", description: "What 1.0 promises: the public API, semver, the stored format and the supported versions." },
  { slug: "browser-support", group: "Reference", title: "Browser support", description: "The browsers 1.0 is tested on, and what happens where a feature is missing." },
  { slug: "security", group: "Reference", title: "Security", description: "What not to persist, storage as untrusted input, and what encryption protects." },
  { slug: "migrate-1.0", group: "Reference", title: "Upgrading to 1.0", description: "From 0.5 to 1.0: what can need a change, and what you get." },
  { slug: "typescript", group: "Reference", title: "TypeScript and typed keys", description: "Inference, options that make impossible states fail to compile, and typed keys via SmartStateRegistry." },
  { slug: "api", group: "Reference", title: "API reference", description: "Every package of the family, what it exports and every option." },
  { slug: "api/core", group: "API", title: "@smart-state/core", description: "createSmartState, the by-key functions, cookies, the format: the framework-free engine." },
  { slug: "api/react", group: "API", title: "@smart-state/react", description: "useSmartState, useSmartSelector, the by-key functions and @smart-state/react/server." },
  { slug: "api/vue", group: "API", title: "@smart-state/vue", description: "useState with a reactive key, deepWatch, shallow and hydrate, SmartStatePlugin and cookies." },
  { slug: "api/nuxt", group: "API", title: "@smart-state/nuxt", description: "The Nuxt module: useSmartState, useCookieStorage, payload transfer and nuxt.config defaults." },
  { slug: "api/solid", group: "API", title: "@smart-state/solid", description: "createSmartState for Solid 1.8+ and 2: an accessor, a setter and controls." },
  { slug: "api/svelte", group: "API", title: "@smart-state/svelte", description: "smartState for Svelte 5: a reactive .current, and a Svelte store." },
];

export type TocEntry = { id: string; text: string; depth: 2 | 3 };
export type DocPage = Doc & { minutes: number; html: string; toc: TocEntry[]; source: string };
export type Release = { pkg: string; version: string; date: string; url: string; html: string; summary: string };

hljs.registerLanguage("bash", bash);
hljs.registerLanguage("diff", diff);
hljs.registerLanguage("json", json);
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("xml", xml);
const LANGUAGE: Record<string, string> = {
  bash: "bash",
  sh: "bash",
  diff: "diff",
  json: "json",
  js: "javascript",
  ts: "typescript",
  tsx: "typescript",
  typescript: "typescript",
  html: "xml",
  vue: "xml",
  svelte: "xml",
};

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const read = (path: string) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");

/** a highlighted block of code, the same markup in the guide and on the pages */
export function highlight(code: string, lang: string, title?: string): string {
  const language = LANGUAGE[lang];
  const body = language ? hljs.highlight(code.replace(/\n$/, ""), { language }).value : escapeHtml(code.replace(/\n$/, ""));
  const name = title ? `<span class="code-title">${escapeHtml(title)}</span>` : "";
  return `<pre class="code" data-lang="${escapeHtml(lang || "text")}">${name}<code>${body}</code></pre>`;
}

/** one block per framework, shown by CSS from <html data-fw>, with a tab bar to switch */
function codeSet(blocks: Partial<Record<Fw, string>>, where: string): string {
  const pick = (fw: Fw): Fw | undefined => (blocks[fw] ? fw : fw === "nuxt" && blocks.vue ? "vue" : undefined);
  const missing = FWS.filter((fw) => !pick(fw));
  if (missing.length) {
    console.error(`${where}: a framework code set has no ${missing.join(", ")}`);
    process.exit(1);
  }
  const tabs = FWS.map((fw) => `<button type="button" class="ct" data-fw-pick="${fw}" data-fw="${fw}">${fw === "vanilla" ? "Vanilla" : NAMES[fw]}</button>`).join("");
  const panes = FWS.map((fw) => {
    const from = pick(fw)!;
    const note = from !== fw ? `<p class="fw-same">In Nuxt, the same code works as it is, with auto-imports.</p>` : "";
    return `<div class="fw-pane" data-fw="${fw}">${note}${blocks[from]}</div>`;
  }).join("");
  return `<div class="code-set"><div class="code-tabs" role="group" aria-label="Show the code for">${tabs}</div>${panes}</div>`;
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

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const isFw = (value: string): value is Fw => (FWS as readonly string[]).includes(value);

// what a link of the Markdown may lead to: the web, a mail, or an address of
// the site itself. Any other scheme (javascript:, data:, vbscript:, ...) and
// an address that leaves the site without one (//host, /\host) is refused.
// The scheme is read as a browser reads it, without the blanks and controls
// it skips
function hrefKind(href: string): "external" | "mailto" | "site" | "refused" {
  const bare = href.replace(/[\u0000- \u007f]/g, "");
  if (/^https?:/i.test(bare)) return "external";
  if (/^mailto:/i.test(bare)) return "mailto";
  if (/^[a-z][a-z0-9+.-]*:/i.test(bare) || /^[\\/][\\/]/.test(bare)) return "refused";
  return "site";
}

const FW_BLOCK = /<fw-block data-fw="([a-z]+)">([\s\S]*?)<\/fw-block>/g;

// `from` is the address of the page the markdown becomes: a link to "#x"
// is checked against it
function render(markdown: string, links: Array<{ from: string; href: string }>, from: string) {
  const slug = slugger();
  const toc: TocEntry[] = [];
  const marked = new Marked({ gfm: true });
  type Parser = { parser: { parseInline: (t: Tokens.Generic[]) => string } };
  marked.use({
    renderer: {
      heading(this: Parser, token: Tokens.Heading) {
        const inner = this.parser.parseInline(token.tokens as Tokens.Generic[]);
        const text = plain(inner);
        const id = slug(text);
        if (token.depth === 2 || token.depth === 3) toc.push({ id, text, depth: token.depth });
        return `<h${token.depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true" tabindex="-1">#</a>${inner}</h${token.depth}>\n`;
      },
      // ```tsx fw=react title=Theme.tsx: one framework's block of a set
      code(token: Tokens.Code) {
        const [lang = "", ...meta] = (token.lang ?? "").split(/\s+/);
        const opts = Object.fromEntries(meta.map((m) => m.split("=") as [string, string]));
        if (opts.fw !== undefined && !isFw(opts.fw)) fail(`${from}: a code block names fw=${opts.fw}, which is none of ${FWS.join(", ")}`);
        const html = highlight(token.text, lang, opts.title);
        return opts.fw ? `<fw-block data-fw="${opts.fw}">${html}</fw-block>\n` : html;
      },
      // the Markdown is text: a tag written in it is shown, never run
      html(token: Tokens.HTML | Tokens.Tag) {
        return escapeHtml(token.text);
      },
      link(this: Parser, token: Tokens.Link) {
        const inner = this.parser.parseInline(token.tokens as Tokens.Generic[]);
        const href = token.href;
        const kind = hrefKind(href);
        if (kind === "refused") {
          console.warn(`  ${from}: a link to ${JSON.stringify(href)} is shown as text: only http, https, mailto and addresses of the site are links`);
          return inner;
        }
        if (kind === "external") return `<a href="${escapeHtml(href)}" rel="noopener">${inner}</a>`;
        if (kind === "mailto") return `<a href="${escapeHtml(href)}">${inner}</a>`;
        links.push({ from, href });
        return `<a href="${escapeHtml(href)}">${inner}</a>`;
      },
      image(token: Tokens.Image) {
        if (hrefKind(token.href) !== "external" && hrefKind(token.href) !== "site") fail(`${from}: an image from ${JSON.stringify(token.href)}: only http, https and addresses of the site are images`);
        const title = token.title ? ` title="${escapeHtml(token.title)}"` : "";
        return `<img src="${escapeHtml(token.href)}" alt="${escapeHtml(token.text)}"${title}>`;
      },
      table(this: Parser, token: Tokens.Table) {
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
  let html = marked.parse(markdown, { async: false }) as string;
  // consecutive framework blocks become one set
  html = html.replace(/(?:<fw-block data-fw="[a-z]+">[\s\S]*?<\/fw-block>\s*)+/g, (run) => {
    const blocks: Partial<Record<Fw, string>> = {};
    for (const m of run.matchAll(FW_BLOCK)) blocks[m[1] as Fw] = m[2]!;
    return codeSet(blocks, from);
  });
  return { html, toc, allIds: [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!) };
}

// the guide
const links: Array<{ from: string; href: string }> = [];
const anchors = new Map<string, Set<string>>();
const minutes = (html: string) => Math.max(1, Math.round(plain(html).split(/\s+/).length / 220));
const docs: DocPage[] = DOCS.map((d) => {
  const source = `site/docs/${d.slug}.md`;
  const out = render(read(join(repoDir, source)), links, `/docs/${d.slug}`);
  anchors.set(`/docs/${d.slug}`, new Set(out.allIds));
  return { ...d, minutes: minutes(out.html), html: out.html, toc: out.toc, source };
});

// the migration guide, a page of its own
const migrateOut = render(read(join(siteDir, "docs", "migrate.md")), links, "/migrate");
anchors.set("/migrate", new Set(migrateOut.allIds));

// every link inside a site leads somewhere: a page of its guide and, if it
// names one, a heading of it, or one of the site's own pages
function checkLinks(site: SiteId, links: Array<{ from: string; href: string }>, anchors: Map<string, Set<string>>, pages: Set<string>, homeAnchors: Set<string>) {
  const broken: string[] = [];
  for (const { from, href } of links) {
    const [path = "", hash] = href.split("#");
    const target = path === "" ? from : path;
    if (target === "/" && hash && homeAnchors.has(hash)) continue;
    if (pages.has(target) && !hash) continue;
    const ids = anchors.get(target);
    if (!ids) broken.push(`${from} -> ${href} (no such page)`);
    else if (hash && !ids.has(hash)) broken.push(`${from} -> ${href} (no such heading)`);
  }
  if (broken.length) {
    console.error(`broken links on the ${site} site:\n  ${broken.join("\n  ")}`);
    process.exit(1);
  }
}
checkLinks("family", links, anchors, new Set(["/", "/docs", "/changelog", "/migrate", ...FWS.map((fw) => `/${fw}`)]), new Set(["demos", "compare", "features", "frameworks", "sponsor"]));

// the five framework sites: each its own guide, examples and migration page,
// written for its framework in sites/<framework>/, and the code of its home
// page highlighted here. Their links are checked against their own pages:
// another site of the family is an absolute address
export type ChildContent = {
  docs: DocPage[];
  docGroups: { name: string; slugs: string[] }[];
  examples: { html: string; toc: TocEntry[] };
  migrate: { html: string; toc: TocEntry[] } | null;
  code: { hero: string; ssr: string };
};
// the ids FwHome gives its sections
export const CHILD_HOME_ANCHORS = ["why", "demos", "features", "ssr", "no-flash", "compare", "faq", "family", "sponsor"];
const children = {} as Record<ChildId, ChildContent>;
for (const id of CHILD_IDS) {
  const copy = COPY[id];
  const dir = `site/sites/${id}`;
  const own: Array<{ from: string; href: string }> = [];
  const ids = new Map<string, Set<string>>();
  const page = (file: string, path: string) => {
    const out = render(read(join(repoDir, dir, file)), own, path);
    ids.set(path, new Set(out.allIds));
    return out;
  };
  const childDocs: DocPage[] = copy.docs.map((d) => {
    const out = page(`docs/${d.slug}.md`, `/docs/${d.slug}`);
    return { ...d, minutes: minutes(out.html), html: out.html, toc: out.toc, source: `${dir}/docs/${d.slug}.md` };
  });
  const ex = page("examples.md", "/examples");
  const mig = copy.migrate ? page("migrate.md", "/migrate") : null;
  // the home page's own links, checked like the guide's
  for (const f of copy.features.items) own.push({ from: "/ (features)", href: f.href });
  if (copy.ssr.href) own.push({ from: "/ (ssr)", href: copy.ssr.href });
  checkLinks(id, own, ids, new Set(["/", "/docs", "/changelog", "/examples", ...(copy.migrate ? ["/migrate"] : [])]), new Set(CHILD_HOME_ANCHORS));
  children[id] = {
    docs: childDocs,
    docGroups: [...new Set(copy.docs.map((d) => d.group))].map((name) => ({ name, slugs: copy.docs.filter((d) => d.group === name).map((d) => d.slug) })),
    examples: { html: ex.html, toc: ex.toc },
    migrate: mig ? { html: mig.html, toc: mig.toc } : null,
    code: { hero: highlight(copy.hero.code.source.trim(), copy.hero.code.lang, copy.hero.code.file), ssr: highlight(copy.ssr.code.source.trim(), copy.ssr.code.lang, copy.ssr.code.file) },
  };
}

// the changelogs, newest first, as release-please writes them, one per package
const releases: Release[] = [];
for (const [dir, pkg] of [
  ["react", "@smart-state/react"],
  ["vue", "@smart-state/vue"],
  ["nuxt", "@smart-state/nuxt"],
  ["core", "@smart-state/core"],
  ["solid", "@smart-state/solid"],
  ["svelte", "@smart-state/svelte"],
] as const) {
  const file = join(packagesDir, dir, "CHANGELOG.md");
  if (!existsSync(file)) continue;
  for (const part of read(file).split(/^## /m).slice(1)) {
    const [head = "", ...rest] = part.split("\n");
    const m = head.match(/^\[([^\]]+)\]\(([^)]+)\)\s*\((\d{4}-\d{2}-\d{2})\)/);
    if (!m) continue;
    const body = rest.join("\n").replace(/^### /gm, "#### ").trim();
    const out = render(body, [], "changelog");
    // commit links are the hash in brackets: shown short, as a reference
    const html = out.html.replace(
      /\(<a href="(https:\/\/github\.com\/[^"]+\/commit\/[0-9a-f]+)" rel="noopener">([0-9a-f]{7})<\/a>\)/g,
      '<a class="sha" href="$1" rel="noopener">$2</a>',
    );
    const items = [...body.matchAll(/^\* (.+?) \(\[/gm)].map((x) => x[1] ?? "");
    releases.push({
      pkg,
      version: m[1] ?? "",
      url: m[2] ?? "",
      date: m[3] ?? "",
      html,
      summary: items.slice(0, 3).join("; ") + (items.length > 3 ? `; and ${items.length - 3} more` : ""),
    });
  }
}
releases.sort((a, b) => (a.date === b.date ? a.pkg.localeCompare(b.pkg) : a.date < b.date ? 1 : -1));
if (!releases.length) {
  console.error("CHANGELOG.md: no release found");
  process.exit(1);
}

const version = (JSON.parse(read(join(packagesDir, "core", "package.json"))) as { version: string }).version;
const released = releases.some((r) => r.version === version);

// the samples, in every framework, highlighted once here
const samples = Object.fromEntries(
  Object.entries(SAMPLES).map(([name, s]) => [
    name,
    Object.fromEntries(FWS.map((fw) => [fw, highlight(s.code[fw].trim(), langOf(fw, s.file[fw]), s.file[fw])])),
  ]),
) as Record<keyof typeof SAMPLES, Record<Fw, string>>;

// each adapter, as an app ships it: its published ESM entry bundled with
// the core, the framework left out, minified and gzipped. Measured here,
// every build, so the numbers on the page are the numbers of the release.
const ENTRIES: Array<[string, string, string[]]> = [
  ["core", "node_modules/@smart-state/core/dist/index.js", []],
  ["react", "node_modules/@smart-state/react/dist/index.js", ["react"]],
  ["vue", "node_modules/@smart-state/vue/dist/index.js", ["vue"]],
  ["solid", "node_modules/@smart-state/solid/dist/index.js", ["solid-js", "solid-js/*"]],
  ["svelte", "node_modules/@smart-state/svelte/dist/index.js", ["svelte", "svelte/*"]],
];
const sizes: Record<string, number> = {};
for (const [name, entry, external] of ENTRIES) {
  const result = await Bun.build({
    entrypoints: [join(siteDir, entry)],
    minify: true,
    target: "browser",
    format: "esm",
    external,
    define: { "process.env.NODE_ENV": '"production"' },
  });
  if (!result.success) {
    console.error(`size of ${name}:`, result.logs);
    process.exit(1);
  }
  const code = new Uint8Array(await result.outputs[0]!.arrayBuffer());
  sizes[name] = gzipSync(code, { level: 9 }).length;
}

const out =
  "// generated by scripts/content.ts from docs/, ../packages/*/CHANGELOG.md, ../packages/core/package.json and lib/snippets.ts: do not edit\n" +
  "export type TocEntry = { id: string; text: string; depth: 2 | 3 };\n" +
  "export type DocPage = { slug: string; title: string; description: string; group: string; minutes: number; html: string; toc: TocEntry[]; source: string };\n" +
  "export type ChildContent = { docs: DocPage[]; docGroups: { name: string; slugs: string[] }[]; examples: { html: string; toc: TocEntry[] }; migrate: { html: string; toc: TocEntry[] } | null; code: { hero: string; ssr: string } };\n" +
  "export type Release = { pkg: string; version: string; date: string; url: string; html: string; summary: string };\n" +
  `export const version: string = ${JSON.stringify(version)};\n` +
  `export const released: boolean = ${JSON.stringify(released)};\n` +
  `export const docs: DocPage[] = ${JSON.stringify(docs)};\n` +
  `export const docGroups: { name: string; slugs: string[] }[] = ${JSON.stringify(
    [...new Set(DOCS.map((d) => d.group))].map((name) => ({ name, slugs: DOCS.filter((d) => d.group === name).map((d) => d.slug) })),
  )};\n` +
  `export const migrate: { html: string; toc: TocEntry[] } = ${JSON.stringify({ html: migrateOut.html, toc: migrateOut.toc })};\n` +
  `export const releases: Release[] = ${JSON.stringify(releases)};\n` +
  `export const samples: Record<${Object.keys(SAMPLES)
    .map((k) => JSON.stringify(k))
    .join(" | ")}, Record<"react" | "vue" | "nuxt" | "solid" | "svelte" | "vanilla", string>> = ${JSON.stringify(samples)};\n` +
  `export const sizes: Record<"core" | "react" | "vue" | "solid" | "svelte", number> = ${JSON.stringify(sizes)};\n` +
  `export const sites: Record<"react" | "vue" | "nuxt" | "solid" | "svelte", ChildContent> = ${JSON.stringify(children)};\n`;

const target = join(siteDir, "content.gen.ts");
if (!existsSync(target) || read(target) !== out) writeFileSync(target, out);
console.log(
  `  content: ${docs.length} guide pages, ${releases.length} releases, ${Object.keys(samples).length} samples × ${FWS.length}, sizes ${Object.entries(sizes)
    .map(([k, v]) => `${k} ${(v / 1024).toFixed(2)} kB`)
    .join(", ")}`,
);
