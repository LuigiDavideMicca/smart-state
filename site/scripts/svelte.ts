// The Svelte demos, compiled ahead of time: widgets/svelte/*.svelte into
// widgets/svelte/gen/*.js (ignored by git), client code in runes mode, with
// no CSS of their own (the site's stylesheet styles them). The page then
// loads plain JavaScript: no compiler, no eval, nothing a CSP refuses.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compile } from "svelte/compiler";

const dir = join(import.meta.dir, "..", "widgets", "svelte");
const out = join(dir, "gen");
mkdirSync(out, { recursive: true });
let written = 0;
const files = readdirSync(dir).filter((f) => f.endsWith(".svelte"));
for (const file of files) {
  const source = readFileSync(join(dir, file), "utf8");
  const { js, warnings } = compile(source, {
    filename: file,
    generate: "client",
    runes: true,
    css: "external",
    dev: false,
  });
  for (const w of warnings) console.warn(`  svelte: ${file}: ${w.message}`);
  const target = join(out, file.replace(/\.svelte$/, ".js"));
  const code = `// compiled from ../${file} by scripts/svelte.ts: do not edit\n${js.code}`;
  if (!existsSync(target) || readFileSync(target, "utf8") !== code) {
    writeFileSync(target, code);
    written++;
  }
  const types = target.replace(/\.js$/, ".d.ts");
  const decl = `import type { Component } from "svelte";\ndeclare const component: Component;\nexport default component;\n`;
  if (!existsSync(types)) writeFileSync(types, decl);
}
console.log(`  svelte: ${files.length} components${written ? `, ${written} compiled` : ", unchanged"}`);
