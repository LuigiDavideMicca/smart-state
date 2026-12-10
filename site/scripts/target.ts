// Which site the browser checks visit, and how they reach it. One process
// serves the six sites and tells them apart by the Host of the request
// (sites.ts), so a check names the site it wants:
//
//   node scripts/e2e.ts http://127.0.0.1:3000 --site=vue
//
// and the browser is sent to that site's own name on the same port, resolved
// to this machine (Chromium's --host-resolver-rules): the server sees the
// host a visitor's browser would send. Without --site it is the family's, at
// the address given. A framework site's pages are the ones its sitemap
// lists, so a page the sitemap forgets is a page no check visits, and the
// e2e check says so.
import http from "node:http";
import { PAGES } from "./pages.ts";

const SITES = ["family", "react", "vue", "nuxt", "solid", "svelte"];
export const hostOf = (site: string) => (site === "family" ? "smart-state.luigimicca.com" : `${site}-smart-state.luigimicca.com`);

export type Answer = { status: number; headers: http.IncomingHttpHeaders; text: string };
export type Target = {
  site: string;
  family: boolean;
  pages: string[];
  /** where the browser goes: the site's own name, on the server's port */
  origin: string;
  /** chromium.launch({ args }): the site's name resolves to this machine */
  args: string[];
  /** a request outside the browser, to the server, as that site (no redirect followed) */
  get: (path: string, headers?: Record<string, string>) => Promise<Answer>;
};

/** the arguments of a check: what is not a --flag, and the flags. --pages names pages
 * without their first slash, home for /: a shell on Windows rewrites an argument that starts with one */
export function args(argv = process.argv.slice(2)) {
  const flags = Object.fromEntries(argv.filter((a) => a.startsWith("--")).map((a) => a.slice(2).split("=") as [string, string?]));
  return { rest: argv.filter((a) => !a.startsWith("--")), site: flags.site, pages: flags.pages?.split(",").map((p: string) => (p === "home" ? "/" : p.startsWith("/") ? p : `/${p}`)) };
}

export async function target(base: string, asked?: string): Promise<Target> {
  if (asked !== undefined && !SITES.includes(asked)) throw new Error(`--site=${asked}: not one of ${SITES.join(", ")}`);
  const at = new URL(base);
  const host = asked ? `${hostOf(asked)}:${at.port || "80"}` : at.host;
  const get = (path: string, headers: Record<string, string> = {}) =>
    new Promise<Answer>((resolve, reject) => {
      const req = http.request({ host: at.hostname, port: at.port || 80, path, headers: { ...headers, host } }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, text: Buffer.concat(chunks).toString("utf8") }));
      });
      req.on("error", reject);
      req.end();
    });
  const site = /data-site="([a-z]+)"/.exec((await get("/")).text)?.[1] ?? "family";
  if (asked && asked !== site) throw new Error(`asked for the ${asked} site and ${base} answered as ${site}`);
  const shared = {
    site,
    family: site === "family",
    origin: asked ? `http://${host}` : at.origin,
    // the name resolves here, and is taken as the https site it is in production (a secure context)
    args: asked ? [`--host-resolver-rules=MAP ${hostOf(asked)} ${at.hostname}`, `--unsafely-treat-insecure-origin-as-secure=http://${host}`] : [],
    get,
  };
  if (site === "family") return { ...shared, pages: PAGES };
  const xml = (await get("/sitemap.xml")).text;
  return { ...shared, pages: [...xml.matchAll(/<loc>https:\/\/[^/<]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]!) };
}
