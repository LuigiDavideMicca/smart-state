import { defineClient, type ClientPlugin } from "borgo-framework";

// The Svelte demos (widgets/svelte/*.svelte), compiled by Svelte's own
// compiler when the build bundles them: client code in runes mode, with no CSS
// of their own (the site's stylesheet styles them). The page loads plain
// JavaScript: no compiler, no eval, nothing a CSP refuses. widgets/mount.ts
// imports them with import() inside the Demo island's effect, so the server,
// which renders islands from source, never reads a .svelte file.
const svelte: ClientPlugin = {
  name: "svelte",
  setup(build) {
    build.onLoad({ filter: /\.svelte$/ }, async ({ path }: { path: string }) => {
      const { compile } = await import("svelte/compiler");
      const { js, warnings } = compile(await Bun.file(path).text(), {
        filename: path,
        generate: "client",
        runes: true,
        css: "external",
        dev: false,
      });
      for (const w of warnings) console.warn(`  svelte: ${path}: ${w.message}`);
      return { contents: js.code, loader: "js" };
    });
  },
};

export const client = defineClient({ plugins: [svelte], islands: true });
