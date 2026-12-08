// The demos run the family's own packages, from this repository: their
// sources are copied into pkg/ (ignored by git) before every build, and
// tsconfig.json's paths name them, so `import … from "@smart-state/react"`
// resolves here, in Bun's bundler and in the render service alike. Copies,
// not links: a link would resolve react, vue or svelte from the package's
// own node_modules, and a page with two Reacts breaks. Copied, every import
// of a framework climbs to the site's node_modules, one of each.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const site = join(import.meta.dir, "..");
const packages = join(site, "..", "packages");
const vendor = join(site, "pkg");
const NAMES = ["core", "react", "vue", "solid", "svelte"] as const;

const signature = (dir: string): string =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => {
      const path = join(e.parentPath, e.name);
      return `${path.slice(dir.length)}:${readFileSync(path, "utf8")}`;
    })
    .sort()
    .join("\n");

let changed = 0;
for (const name of NAMES) {
  const from = join(packages, name, "src");
  if (!existsSync(from)) {
    console.error(`vendor: ${from} is missing; the site is built from the repository root`);
    process.exit(1);
  }
  const to = join(vendor, name);
  if (existsSync(to) && signature(to) === signature(from)) continue;
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  changed++;
}
writeFileSync(
  join(vendor, "README.md"),
  "Copied from ../packages/*/src by scripts/vendor.ts before every build. Do not edit: edit the package.\n",
);
console.log(`  vendor: ${NAMES.length} packages${changed ? `, ${changed} refreshed` : ", unchanged"}`);
