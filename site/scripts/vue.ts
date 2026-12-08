// build-time bundle of what moves on the site: vue/main.ts, with Vue's
// runtime and the published vue-smart-state, into public/vue/app.js, loaded
// by index.html as a same-origin module, which the default
// Content-Security-Policy allows. Vue's runtime build has no template
// compiler, so nothing in the bundle evaluates a string: the components are
// render functions. Compressed siblings are written beside it for the front
// to serve.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const siteDir = join(import.meta.dir, "..");
const outDir = join(siteDir, "public", "vue");
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

const result = await Bun.build({
  entrypoints: [join(siteDir, "vue", "main.ts")],
  target: "browser",
  format: "esm",
  minify: true,
  // Vue's compile-time flags: the production runtime, without the Options
  // API (every component here is setup() and a render function) or devtools
  define: {
    "process.env.NODE_ENV": '"production"',
    __VUE_OPTIONS_API__: "false",
    __VUE_PROD_DEVTOOLS__: "false",
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
  },
});
if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const code = await result.outputs[0]!.text();
// a string evaluated at run time would be refused by the page's policy
if (/\bnew Function\b|\beval\(/.test(code)) {
  console.error("public/vue/app.js: the bundle evaluates code, which the page's CSP refuses");
  process.exit(1);
}
const bytes = Buffer.from(code);
writeFileSync(join(outDir, "app.js"), bytes);
const gz = gzipSync(bytes, { level: 9 });
writeFileSync(join(outDir, "app.js.gz"), gz);
writeFileSync(join(outDir, "app.js.br"), brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
console.log(`  vue: public/vue/app.js, ${(bytes.length / 1024).toFixed(1)} kB, ${(gz.length / 1024).toFixed(1)} kB gzipped`);
