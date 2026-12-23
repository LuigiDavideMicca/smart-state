// Code, coloured when the site is built and never in a browser: the blocks of
// the guide (content.ts hands them here), and the samples of the pages
// (scripts/samples.ts).
import type { ContentFence } from "borgo-framework";
import core from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import diff from "highlight.js/lib/languages/diff";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import { FWS, NAMES, type Fw } from "../widgets/shared";

// an instance of its own: borgo loads every language into the shared one
const hljs = core.newInstance();
// each language brings its short names (ts, tsx, js, sh, html); highlight.js
// has none for a Vue or a Svelte file, which read as markup
for (const [name, language] of Object.entries({ bash, diff, javascript, json, typescript, xml })) hljs.registerLanguage(name, language);
hljs.registerAliases(["vue", "svelte"], { languageName: "xml" });

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** a highlighted block of code, the same markup in the guide and on the pages */
export function highlight(code: string, lang: string, title?: string): string {
  const body = hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang }).value : escapeHtml(code);
  const name = title ? `<span class="code-title">${escapeHtml(title)}</span>` : "";
  return `<pre class="code" data-lang="${escapeHtml(lang || "text")}">${name}<code>${body}</code></pre>`;
}

/**
 * A block of the guide. A run of ```tsx fw=react, ```vue fw=vue… is one set:
 * a pane per framework, shown by CSS from <html data-fw>, under a tab bar.
 * Nuxt reads Vue's block when it has none of its own; a set without one of
 * the other frameworks fails the build at its line.
 */
export function guideCode({ lang, title, code, meta, group, index }: ContentFence): string {
  const html = highlight(code, lang, title);
  if (meta.fw === undefined) return html;
  const set = group.map((fence) => fence.meta.fw ?? "(none)");
  const stray = set.find((fw) => !(FWS as readonly string[]).includes(fw));
  if (stray) throw new Error(`a framework code set holds a block with fw=${stray}, and each is one of ${FWS.join(", ")}`);
  const missing = FWS.filter((fw) => !set.includes(fw) && !(fw === "nuxt" && set.includes("vue")));
  if (missing.length) throw new Error(`a framework code set has no ${missing.join(", ")}`);

  const pane = (fw: string, note = "") => `<div class="fw-pane" data-fw="${fw}">${note}${html}</div>`;
  const tab = (fw: Fw) => `<button type="button" class="ct" data-fw-pick="${fw}" data-fw="${fw}">${fw === "vanilla" ? "Vanilla" : NAMES[fw]}</button>`;
  return [
    index === 0 && `<div class="code-set"><div class="code-tabs" role="group" aria-label="Show the code for">${FWS.map(tab).join("")}</div>`,
    pane(meta.fw),
    meta.fw === "vue" && !set.includes("nuxt") && pane("nuxt", `<p class="fw-same">In Nuxt, the same code works as it is, with auto-imports.</p>`),
    index === group.length - 1 && "</div>",
  ]
    .filter(Boolean)
    .join("");
}
