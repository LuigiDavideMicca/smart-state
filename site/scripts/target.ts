// Which site a running server is (the family's, or a framework's: SITE), and
// its pages, for the browser checks. A framework site's frame says which it
// is (data-site); its pages are the ones its sitemap lists, so a page the
// sitemap forgets is a page no check visits, and the e2e check says so.
import { PAGES } from "./pages.ts";

export type Target = { site: string; family: boolean; pages: string[] };

export async function target(origin: string): Promise<Target> {
  const home = await (await fetch(`${origin}/`)).text();
  const site = /data-site="([a-z]+)"/.exec(home)?.[1] ?? "family";
  if (site === "family") return { site, family: true, pages: PAGES };
  const xml = await (await fetch(`${origin}/sitemap.xml`)).text();
  const pages = [...xml.matchAll(/<loc>https:\/\/[^/<]+(\/[^<]*)<\/loc>/g)].map((m) => m[1]!);
  return { site, family: false, pages };
}
